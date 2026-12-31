# Token usage

Measured with [ccusage](https://github.com/ryoppippi/ccusage) on the machine that wrote the code.
Only this project is counted. Cost is the ccusage estimate at API prices, not a bill.
Each stage is the difference between two readings, taken right before its commit; what was
spent after the last reading, including the final report, is not in the table.
Models: claude-opus-5-6.

| Stage | Input | Output | Cache creation | Cache read | Total tokens | Estimated cost |
|---|---:|---:|---:|---:|---:|---:|
| Setup and stage 1: CPU and boot | 82 | 151,000 | 340,019 | 8,497,279 | 8,988,380 | $7.44 |
| Stages 2 to 4: card, machine, finish | 44 | 108,324 | 248,225 | 4,726,405 | 5,082,998 | $5.10 |
| **Total** | 126 | 259,324 | 588,244 | 13,223,684 | 14,071,378 | $12.54 |
