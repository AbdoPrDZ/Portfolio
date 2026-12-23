import type { ExhibitTexts } from "../schema.ts";

export const c2: ExhibitTexts = {
  "c2.0.reception.computer": {
    title: "The cable is unplugged",
    text: "A computer that answers with its network cable unplugged. Labels show what a local model needs: a processor, memory and patience.",
  },
  "c2.1.request.walk": {
    title: "One request, step by step",
    text: "A question, a look into the memory, a tool, an approval and the answer. The visitor walks beside the request and gives the approval.",
  },
  "c2.2.memory.limits": {
    title: "What it may do alone",
    text: "LocalMind remembers between chats and searches its memory when it needs to. Files stay inside allowed folders, and shell commands are off by default and need approval.",
  },
  "c2.3.dialect.filter": {
    title: "Which Darija is this?",
    text: "Most Darija data is Moroccan, not Algerian. A model trained on it sounds fluent and wrong. The visitor feeds phrases to a filter that tells them apart.",
  },
  "c2.4.failure.echo": {
    title: "Why did it repeat every question?",
    text: "The first model gave questions back as answers. 82% of its examples were translation pairs, which had taught it to repeat its input.",
  },
  "c2.4.failure.cost": {
    title: "What does training without a graphics card cost?",
    text: "2.76 seconds for each example on an ordinary processor. The bottleneck is data: about 1,400 examples of the 10,000 or more it needs. There is no usable model yet.",
  },
};
