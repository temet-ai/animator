# How Dawid reviews, and what that asks of the work

- He judges the first version he sees, often zoomed in on his phone. A close-up of one figure
  matters as much as the full frame.
- When he reports a problem on the desktop, check the desktop, his real GPU (`anim gpucheck`,
  `anim page --gpu`). He said: "no. look on the desktop. why are you going on about phone."
- Fix what he names, then show it. Do not restate his criticism as a smaller question. Do not
  describe a plan in place of doing it. His words: "you just reframed my criticism to something
  else", "and did you do anything?", "cause you are framing like you are going to, but then you
  do nothing".
- Say plainly what is still wrong. List what you know is open; don't wait for him to find it.
- He is red-green colour blind. Run `anim cvd` on anything colour-coded.
- Reference videos are a starting point, and he may be remembering a different one ("it was a
  different song :P"). Ask for the reference image or clip and work from that.
- His taste file is `~/.claude/taste/dawid.md`. The `quality-reviewer` agent checks against it.
- Every item he raises goes into `scenes/<scene>/dawid.md`, and he is shown no new render until
  every item is fixed: "each item needs to be fixed before a new render". `anim rec` refuses
  while the latest review leaves any item open (`anim dawid <scene>` lists them).
