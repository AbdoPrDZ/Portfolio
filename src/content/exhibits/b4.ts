import type { ExhibitTexts } from "../schema.ts";

export const b4: ExhibitTexts = {
  "b4.0.reception.papers": {
    title: "From a pile to a record",
    text: "The same facts, once as a pile of paper and once as ordered records.",
    show: {
      type: "comparison",
      sides: [
        {
          title: "A pile of paper",
          points: ["Which invoice belongs to whom?", "It takes an hour to find out"],
          sketch: {
            rows: [["Invoice", "A note"], ["Old list", "Invoice?", "Receipt"], ["A phone number"]],
          },
        },
        {
          title: "Records",
          points: ["Every fact has one place", "It takes a second to find it"],
          sketch: {
            rows: [
              ["Client", "Invoice", "Amount"],
              ["Client A", "No. 104", "1,200"],
              ["Client B", "No. 105", "860"],
            ],
          },
        },
      ],
    },
  },
  "b4.1.answers.spreadsheet": {
    title: "A question becomes a spreadsheet",
    text: "Ask about business data inside Odoo, and get a spreadsheet as the answer.",
    show: {
      type: "screen",
      views: [
        {
          title: "The question",
          text: "Somebody asks about the data of their company, in their own words, without leaving Odoo.",
          sketch: {
            rows: [
              ["Odoo"],
              ["Earlier questions", "Question and answer"],
              ["Write a question", "Send"],
            ],
            tall: 1,
          },
        },
        {
          title: "The spreadsheet",
          text: "The answer is a table that can be used further, not only a text to read.",
          sketch: {
            rows: [
              ["This month"],
              ["Product", "Quantity", "Total"],
              ["Rows from the records"],
              ["Sum"],
            ],
            tall: 2,
          },
        },
      ],
    },
  },
  "b4.1.answers.reach": {
    title: "Who reaches which data?",
    text: "One question, asked by different people. The module controls which users reach which data, and the answer follows from that. The people here are examples.",
    show: {
      type: "switchboard",
      choose: "one",
      nothing: "Nobody is asking yet. The question will be: how was this month?",
      options: [
        {
          title: "The director asks",
          result: "May reach sales, stock and accounts. The spreadsheet has all three.",
        },
        {
          title: "Somebody from sales asks",
          result:
            "May reach sales. The spreadsheet has the orders of the month, and nothing from the accounts.",
        },
        {
          title: "Somebody from the warehouse asks",
          result:
            "May reach stock. The spreadsheet shows what came in and what went out, and no prices of sales.",
        },
        {
          title: "A guest asks",
          result:
            "May reach nothing. There is no spreadsheet, however nicely the question is written.",
        },
      ],
    },
  },
  "b4.2.safety.drafts": {
    title: "What happens to unsaved work?",
    text: "Somebody fills in a long form, and then the page reloads. Where should their work be?",
    show: {
      type: "decision-wall",
      options: [
        {
          title: "Only in the browser",
          text: "Simple to build. But after a reload everything is gone.",
        },
        {
          title: "In the record, after every letter",
          text: "Nothing is lost. But everybody else sees half-finished records.",
        },
        {
          title: "In a draft on the server",
          text: "The form changes a draft. The real record changes only at the end.",
        },
      ],
      chosen: 2,
      reason:
        "In J-ERP the draft survives a reload. At the end the record and its lines are saved together, so nobody ever sees only half of an order.",
    },
  },
  "b4.2.safety.deletion": {
    title: "May this record be deleted?",
    text: "A product is not sold any more. But old orders still refer to it.",
    show: {
      type: "decision-wall",
      options: [
        {
          title: "Delete it, and nothing else",
          text: "Quick. But the old orders now point at an empty place.",
        },
        {
          title: "Delete everything that refers to it",
          text: "Tidy. But with one product, years of orders disappear.",
        },
        {
          title: "Refuse, while others refer to it",
          text: "Sometimes a nuisance. But what belongs together stays together.",
        },
      ],
      chosen: 2,
      reason:
        "J-ERP refuses. A record that others still refer to cannot be deleted, so nothing is ever left pointing at an empty place.",
    },
  },
};
