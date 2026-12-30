# BADAS 3.0 · Reinforcement learning for autonomous driving

[Driving experiments and results](https://stevenybuilder.github.io/driving-rl/) · [GPU benchmark](https://stevenybuilder.github.io/driving-rl/#gpu) · [Closed-loop experiments](https://stevenybuilder.github.io/driving-rl/#replanning)

I fine-tuned a one-billion-parameter video planner with GRPO. The planner proposes six trajectories. A batched CUDA implementation of NAVSIM’s PDM scorer evaluates them, and the rewards update adapters in the V-JEPA encoder and the trajectory head.

| Experiment | Baseline | Result |
| --- | ---: | ---: |
| Time per GRPO round, 46 CPU workers vs. one RTX 5090 | 490.5 s | **39.5 s** |
| Open-loop PDMS on 3,397 held-out NAVSIM scenes, before and after GRPO | 81.37 | **89.87** |
| Closed-loop score on 210 WorldEngine development scenes, replanning every 0.5 s vs. switching only when a different maneuver wins | 44.15 | **75.23** |

**How I checked the speedup.** All 204,876 scores matched the CPU reference within 6e-8. I also compared 20,382 held-out scene and plan pairs against the official scorer. [See the timings and checks](https://stevenybuilder.github.io/driving-rl/#gpu).

**Which scenes mattered?** At the same 2,340 updates, training on just the 4,681 scenes the original model failed retained 78% of the full gain. Those scenes account for 6.2% of the training pool. [Compare with supervised training](https://stevenybuilder.github.io/driving-rl/#open-loop).

**Where did it fail?** GRPO improved the first plan, but replacing it every half second made the car drive worse. On 288 test scenes the failure-trained planner scored 74.58 when keeping its initial plan and 47.54 when replanning at every call. [See the replanning study](https://stevenybuilder.github.io/driving-rl/#replanning).

This repository hosts the interactive report and benchmark tables. Open [index.html](index.html) to inspect the page source.
