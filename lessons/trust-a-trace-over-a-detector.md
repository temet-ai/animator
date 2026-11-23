# Trust a trace over a homemade detector

**Seen.** A slide detector written into the scene reported sliding feet that were not there. Time
went into "fixing" it.

**Cause.** The detector's thresholds and contact test were guesses, untested against a known-good
walk.

**Fix.** Print the raw foot positions over one stride (`anim probe <scene> feet --from T --to
T+1 --step 0.02`) and read them. The planted foot held within millimetres.

**Check.** Before trusting a new automatic check, run it on a case known to be good and a case
known to be bad.
