# Darija-LLM-Lab

Fine-tuning a small language model for Algerian Darija on a computer with no GPU.

| | |
|---|---|
| Field | Machine learning |
| Repository | https://github.com/AbdoPrDZ/Darija-LLM-Lab (public; code MIT, data not redistributable) |
| Created / last push | 2026-10 / 2026-10-03 |
| Stack | Python, Qwen3-0.6B, LoRA (r=16), PowerShell |
| Publish | yes, with the state below |
| Source | README, 2026-12-22 and 23; CV-C, CV-D |

## State

**Work in progress. There is no usable model yet**: the README says the base model still beats both fine-tunes. The
bottleneck is data: about 1,400 examples against the 10,000 to 30,000 needed.

## Why it is a good story

- Most "Darija" datasets are Moroccan, some Tunisian. A model that answers in the wrong dialect sounds fluent, so the
  mistake is silent. The project blocks those sources and audits every example.
- The first version echoed questions back. The cause was found by experiment: 82% of the examples were translation
  pairs, which taught the model to repeat its input.
- It measures what a CPU can do: 2.76 seconds per example on an i7-10700.

## Figures from the README (read again on 2026-12-23)

- Now 1,383 examples: 700 translations (capped), 607 marketplace chats, 76 written by hand. None is Moroccan or Tunisian.
- LoRA trains 1.665% of the parameters. Speed: 2.76 seconds per example, 46 tokens per second.
- **Version 0.1:** 3 rounds over 3,645 examples took 8.1 hours. Asked how many provinces Algeria has, the original model
  gave a wrong number (12), and the trained one repeated the question.
- **Proof of the cause:** trained again without translations, it tried to answer. The answers were wrong, not missing.
- **The filter** has four parts: only sources marked as Algerian are allowed; foreign markers are refused; every example is
  audited; and what is written by hand is checked when it is saved.
- **Words in its rules.** Tunisian: `برشا`, `باهي`, and the fairy-tale beginning `كان يا ما كان`. Moroccan: `مزيان`, `دابا`,
  `شنو`, `بغيت`. Said by all neighbours, so never counted: `بزاف`, `كاع`, `هاد`, `تما`. Fine: `واش راك`, `راني مليح`.
- A person judges every answer (good, bad, partly), and a correction becomes a new example. No model judges.

## Exhibition

Room in the Local AI Laboratory: a dialect filter that visitors feed with sample phrases, and the "why it echoed"
post-mortem. Use only phrases from the hand-written seed set or the README.
