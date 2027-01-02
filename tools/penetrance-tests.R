# How far does a sound change reach? Step 3: the tests, on what tools/penetrance.js and tools/penetrance.R wrote to DIR.
#   left    how much of who-changes is left unexplained, by the engine's contexts and by finer ones, and how full the contexts are
#   reach   where a change is the rule, the share of words that took it; the same by branch
#   short   the same for short time spans
#   words   do escapes gather in the same words, and do words escape that would have become homophones? (about two minutes)
# Usage: Rscript tools/penetrance-tests.R DIR left|reach|short|words
suppressMessages({library(data.table); library(survival)}); S <- commandArgs(TRUE)[1]; W0 <- commandArgs(TRUE)[2]
if (W0 == "left") {
  L <- rbindlist(lapply(0:3, function(p) fread(file.path(S, sprintf("leaves-%d.tsv", p)), quote = "", colClasses = list(character = c("set", "leaf")))))
  # chance that two words in the same leaf had different fates, x2: 0 = who changes is fully determined, 1 = a coin toss
  L[n > 1, g := 4 * k * (n - k) / (n * (n - 1)) ]
  r <- L[n > 1, .(left = round(weighted.mean(g, n), 3)), by = .(set, how)]; print(dcast(r, set ~ how, value.var = "left"))
  big <- L[n >= 20]; big[, s := k / n]
  br <- c(-.01, .02, .1, .25, .5, .75, .9, .98, 1); lab <- c("0-2", "2-10", "10-25", "25-50", "50-75", "75-90", "90-98", "98-100")
  h <- big[, .(tok = sum(n)), by = .(set, how, bin = cut(s, br, lab))]; h[, pc := round(100 * tok / sum(tok), 1), by = .(set, how)]
  print(dcast(h, how + set ~ bin, value.var = "pc", fill = 0))
}
if (W0 == "reach") {
  L <- rbindlist(lapply(0:3, function(p) fread(file.path(S, sprintf("leaves-%d.tsv", p)), quote = "", colClasses = list(character = c("set", "leaf")))))[how == "fine"]
  H <- rbindlist(lapply(0:3, function(p) fread(file.path(S, sprintf("held-%d.tsv", p)), quote = "", select = c("set","edge","branch","a","y","p","word","out","main"), colClasses = list(character = c("set","a","out","main")))))
  # where the other half of the words says a change is the rule: how many took it (reach); where it says not: how many changed anyway (stray)
  f <- function(x) x[, .(reach = round(100 * mean(y[p >= .5]), 1), n = sum(p >= .5), stray = round(100 * mean(y[p < .5]), 1), n0 = sum(p < .5)), by = .(set, g)]
  H[, g := "all"]; print(dcast(f(H), g ~ set, value.var = c("reach", "stray")))
  H[, g := branch]; r <- f(H[set %in% c("real", "1", "0.97", "0.9")]); print(dcast(r, g ~ set, value.var = c("reach", "stray")), nrows = 40)
  b <- L[n >= 20 & k / n > .5]; cat("\nof the sounds in contexts where most changed (20+ words): share where 98-100% did\n"); print(dcast(b[, .(full = round(100 * sum(n[k / n > .98]) / sum(n)), n = sum(n)), by = .(set, branch)], branch ~ set, value.var = "full"))
}
if (W0 == "short") {
  H <- rbindlist(lapply(0:3, function(p) fread(file.path(S, sprintf("held-%d.tsv", p)), quote = "", select = c("set","edge","a","y","p"), colClasses = list(character = c("set","a")))))
  sp <- c("Sanskrit > Pali", "Old English > Middle English", "Middle Korean > Korean", "Old Polish > Polish", "Middle English > English", "Old Czech > Czech",
          "Old Anatolian Turkish > Turkish", "Old Norse > Icelandic", "Old Norse > Swedish", "Old Norse > Danish", "Middle High German > German")
  H[, span := fifelse(edge %in% sp, "2-8 centuries", "the rest")]
  print(dcast(H[p >= .5, .(r = round(100 * mean(y), 1)), by = .(set, span)], span ~ set, value.var = "r"))
}
if (W0 == "words") {
  H <- rbindlist(lapply(0:3, function(p) fread(file.path(S, sprintf("held-%d.tsv", p)), quote = "", colClasses = list(character = c("set","main","out","a","risk","riskPos","back","riskReal")))))
  for (v in c("risk","riskPos","back","riskReal")) H[, (v) := suppressWarnings(as.integer(get(v)))]
  cat("Escapes in the same word (sounds with a predicted change of 80% or more): pairs that both escaped, observed / expected if independent\n")
  W <- H[p >= .8, .(e = sum(1 - y), v = sum((1 - y)^2), m = sum(1 - p), m2 = sum((1 - p)^2), n = .N), by = .(set, edge, word)][n > 1]
  print(W[, .(escaped = round(sum(e) / sum(n), 3), ratio = round(sum((e^2 - v) / 2) / sum((m^2 - m2) / 2), 2)), by = set])
  D <- H[main != "" & main != a & (out == a | out == main) & !is.na(risk)][, esc := as.integer(out == a)][, st := paste(set, edge, a, half, leaf)]
  D <- D[, if (.N > 5 && sum(esc) > 0 && sum(1 - esc) > 0) .SD, by = st]
  cat("\nDoes a change that would make a homophone get skipped? odds of escaping, x (95%), same leaf, word length held\n")
  for (s in unique(D$set)) for (v in c("risk","riskPos","riskReal","back")) {
    f <- clogit(as.formula(paste("esc ~", v, "+ factor(pmin(len, 9)) + strata(st) + cluster(paste(edge, word))")), D[set == s], method = "efron")
    c0 <- summary(f)$conf.int[1, ]; x <- D[set == s]; cat(sprintf("%-5s %-9s x%.2f (%.2f-%.2f)  at risk %d, escaped %d of them; others %.1f%% escaped\n", s, v, c0[1], c0[3], c0[4], sum(x[[v]]), sum(x[[v]] * x$esc), 100 * mean(x$esc[x[[v]] == 0])))
  }
}
