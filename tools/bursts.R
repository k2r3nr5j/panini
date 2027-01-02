# Do splits bring bursts of word replacement? Step 2 of 2 (step 1: tools/bursts.py; docs/MEASURED.md section 29).
# The published test (Webster, Payne & Pagel 2003; Atkinson et al. 2008): on a tree with branches in amounts of change, the path from
# the root to a language should be longer the more splits lie on it: path = g + b * splits, by phylogenetic regression (phylolm, Pagel's
# lambda). b is the change one split adds. The share of all change due to splits is b * 2(languages - 1) / tree length.
#   delta   log(splits) against log(path): above 1, more splits are found where there is more change, an artefact, not bursts
#   burst   b in centuries of ordinary change, the change not due to splits being spread over the tree's centuries
# Check on the test itself: change made up on the same dated trees at even odds, without bursts and with bursts of a known size.
# Usage: Rscript tools/bursts.R
suppressMessages({library(ape); library(phylolm)})
dir <- file.path(dirname(sub("--file=", "", grep("--file=", commandArgs(), value = TRUE))), "..", "raw", "bursts"); set.seed(1)
nodes <- function(p) { n <- Ntip(p); d <- node.depth.edgelength(structure(within.list(unclass(p), edge.length <- rep(1, nrow(edge))), class = "phylo")); d[1:n] }
test <- function(time, change) {
  n <- Ntip(time); age <- node.depth.edgelength(time)[1:n]; now <- max(age) - age < 1.5 # living languages only
  d <- data.frame(path = node.depth.edgelength(change)[1:n], splits = nodes(time)); rownames(d) <- time$tip.label; d <- d[now, ]
  p <- if (all(now)) time else drop.tip(time, which(!now)); d <- d[p$tip.label, ]; p$edge.length <- pmax(p$edge.length, 1e-6); if (n < 8 || sd(d$splits) == 0) return(NULL)
  m <- tryCatch(suppressWarnings(phylolm(path ~ splits, d, p, model = "lambda")), error = function(e) NULL); if (is.null(m)) return(NULL)
  k <- tryCatch(suppressWarnings(coef(phylolm(log(splits) ~ log(path), d, p, model = "lambda"))[2]), error = function(e) NA)
  s <- summary(m)$coefficients[2, ]; L <- sum(change$edge.length); by <- s[[1]] * 2 * (n - 1)
  c(b = s[[1]], t = s[[3]], share = by / L, burst = s[[1]] / ((L - by) / sum(time$edge.length)), delta = k[[1]])
}
q <- function(x) quantile(x, c(.5, .05, .95), na.rm = TRUE); f <- function(x, k = 2) sprintf(paste0("%.", k, "f (%.", k, "f to %.", k, "f)"), q(x)[1], q(x)[2], q(x)[3])
fake <- function(time, sd, size) { m <- nrow(time$edge); time$edge.length <- time$edge.length * exp(rnorm(m, -sd^2 / 2, sd)) + if (size > 0) rgamma(m, 2, 2 / size) else 0; time }
all <- list()
for (file in list.files(dir, "nwk$", full.names = TRUE)) {
  tr <- read.tree(file, keep.multi = TRUE); T <- tr[seq(1, length(tr), 2)]; C <- tr[seq(2, length(tr), 2)]
  r <- do.call(rbind, Map(test, T, C)); sd <- median(mapply(function(a, b) sd(log(b$edge.length / a$edge.length)[a$edge.length > .1]), T, C))
  cat(sprintf("%-22s %3d languages, spread of branch rates %.2f\n  share due to splits %s | one burst, in centuries %s | trees with t > 2: %.0f%%, t < -2: %.0f%% | delta %s\n", sub(".nwk", "", basename(file)), Ntip(T[[1]]), sd, f(r[, "share"]), f(r[, "burst"], 1), 100 * mean(r[, "t"] > 2), 100 * mean(r[, "t"] < -2), f(r[, "delta"])))
  all[[sub(".nwk", "", basename(file))]] <- c(mean(r[, "burst"]), sqrt(var(r[, "burst"]) + mean((r[, "burst"] / r[, "t"])^2))) # its error: between trees, and within one
  for (size in c(0, 1.3)) { k <- do.call(rbind, lapply(T, function(a) test(a, fake(a, sd, size)))); cat(sprintf("    made up with bursts of %.1f centuries: found %s, t > 2 in %.0f%%\n", size, f(k[, "burst"], 1), 100 * mean(k[, "t"] > 2))) }
}

# all families together, each with its own true size (random effects, DerSimonian & Laird); two studies of one family count as one
pool <- function(m) { y <- m[, 1]; w <- 1 / m[, 2]^2; q <- sum(w * (y - sum(w * y) / sum(w))^2); v <- max(0, (q - length(y) + 1) / (sum(w) - sum(w^2) / sum(w))); w <- 1 / (m[, 2]^2 + v); c(sum(w * y) / sum(w), 1 / sqrt(sum(w)), sqrt(v)) }
m <- do.call(rbind, all); cat("\n"); print(round(`colnames<-`(m, c("burst", "error")), 2))
for (fam in c("Sino-Tibetan", "Indo-European")) { s <- startsWith(rownames(m), fam); r <- c(pool(m[s, ])[1], min(m[s, 2])); m <- rbind(m[!s, ], r); rownames(m)[nrow(m)] <- fam }
print(round(m["Indo-European", ], 2)); ie <- rownames(m) == "Indo-European"; own <- m
say <- function(what, m) { p <- pool(m); cat(sprintf("%s: %.2f centuries (95%% %.2f to %.2f), spread between families %.2f\n", what, p[1], p[1] - 1.96 * p[2], p[1] + 1.96 * p[2], p[3])) }
say("all families, this test", m); say("without Indo-European", m[!ie, ])
# Indo-European, from Douglas et al. 2025 (Table 1): 0.0012 (0.00047 to 0.0023) per split over 0.0095 per thousand years
say("Indo-European as published instead", rbind(m[!ie, ], c(.0012 / .00095, (.0023 - .00047) / 3.92 / .00095)))
# both views of Indo-European averaged; they share much of their data, so the error stays that of one
say("Indo-European as the average of the two", rbind(m[!ie, ], c((m[ie, 1] + .0012 / .00095) / 2, max(m[ie, 2], (.0023 - .00047) / 3.92 / .00095))))
for (i in rownames(m)) say(paste("without", i), m[rownames(m) != i, ])
