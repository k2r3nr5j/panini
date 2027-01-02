# How far does a sound change reach? Step 2 (step 1: tools/penetrance.js).
# For each ancestor sound of each word pair set, a classification tree (rpart) learns on half the words which of them changed, from their
# surroundings. The other half is then counted in the tree's leaves, so that a leaf's share is not flattered by the fitting; then the halves swap.
# "coarse" does the same with the engine's own contexts as the leaves.
# Usage: Rscript tools/penetrance.R tokens-0.tsv leaves-0.tsv held-0.tsv
suppressMessages({library(data.table); library(rpart)})
a <- commandArgs(TRUE); d <- fread(a[1], sep = "\t", quote = "", na.strings = NULL, colClasses = list(character = c("set", "a", "out", "main", "pos", "end", "ctx")))
feat <- c("ctx","pp","pm","pv","np","nm","nv","p2p","p2m","n2p","n2m","lvb","lvh","rvb","rvh","left","right","syll","cons","len","dstress","end","pos")
CAP <- 1500; set.seed(1)
top <- function(x, k) { t <- names(sort(table(x), decreasing = TRUE)); x[!(x %in% head(t, k))] <- "other"; x }
one <- function(u, key) {
  # the same words fall in the same half in every version, real and simulated
  u[, half := (word * 7919L) %% 1009L %% 2L]
  if (nrow(u) > CAP) { keep <- sample(unique(u$word)); u <- u[word %in% keep[cumsum(table(u$word)[as.character(keep)]) <= CAP]] }
  for (f in c("end", "pos", "ctx")) set(u, j = f, value = top(u[[f]], 12))
  ch <- names(which(sapply(u[, ..feat], is.character))); for (f in ch) set(u, j = f, value = factor(u[[f]]))
  res <- list(); held <- list()
  for (h in 0:1) {
    A <- u[half != h]; B <- u[half == h]; if (nrow(A) < 25 || nrow(B) < 25) next
    m <- mean(A$y); lf <- rep(1L, nrow(B)); p <- rep((sum(A$y) + .5) / (nrow(A) + 1), nrow(B))
    if (min(sum(A$y), sum(1 - A$y)) >= 5) {
      t <- rpart(factor(y, 0:1) ~ ., A[, c("y", feat), with = FALSE], method = "class", parms = list(split = "information"),
                 control = rpart.control(cp = 1e-3, minbucket = 7, minsplit = 14, xval = 5, maxsurrogate = 0, maxcompete = 0, maxdepth = 8))
      cpt <- t$cptable; if (nrow(cpt) > 1) t <- prune(t, cp = cpt[which.min(cpt[, "xerror"]), "CP"])
      # where each word of the other half ends up
      fr <- t$frame; fr$yval <- seq_len(nrow(fr)); t2 <- t; t2$frame$yval <- fr$yval; t2$method <- "anova"
      lf <- as.integer(predict(t2, B, type = "vector")); pr <- t$frame$yval2[, 5]; n <- t$frame$n; p <- (pr[lf] * n[lf] + .5) / (n[lf] + 1)
    }
    B[, `:=`(leaf = lf, p = p)]
    res[[length(res) + 1]] <- B[, .(how = "fine", n = .N, k = sum(y)), by = .(leaf = as.character(leaf))]
    res[[length(res) + 1]] <- B[, .(how = "coarse", n = .N, k = sum(y)), by = .(leaf = as.character(ctx))]
    held[[length(held) + 1]] <- B[, .(word, anc, len, y, p, leaf, half, main, out, risk, riskPos, back, riskReal, pos = as.character(pos))]
  }
  if (!length(res)) return(NULL)
  list(cbind(key, rbindlist(res)), cbind(key, rbindlist(held)))
}
L <- list(); H <- list(); ks <- unique(d[, .(set, edge, branch, a)]); setkey(d, set, edge, a)
for (i in seq_len(nrow(ks))) { r <- one(copy(d[.(ks$set[i], ks$edge[i], ks$a[i])]), ks[i]); if (!is.null(r)) { L[[i]] <- r[[1]]; H[[i]] <- r[[2]] } }
fwrite(rbindlist(L), a[2], sep = "\t"); fwrite(rbindlist(H), a[3], sep = "\t"); cat(a[1], nrow(ks), "sounds\n")
