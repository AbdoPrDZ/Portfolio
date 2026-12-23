import type { ExhibitTexts } from "../schema.ts";

export const b2: ExhibitTexts = {
  "b2.0.reception.copying": {
    title: "One order, typed five times",
    text: "An order for 17 boxes. On one side people copy it by hand, on the other side it moves by itself.",
    show: {
      type: "comparison",
      sides: [
        {
          title: "Typed five times",
          points: [
            "The order is written down when the customer calls",
            "Then it is typed again for stock, delivery and invoice",
            "In the accounts, 17 boxes have become 71",
            "Five lists, and nobody knows which one is right",
          ],
        },
        {
          title: "Typed once",
          points: [
            "The order is typed one time",
            "Stock, delivery, invoice and accounts all read it",
            "A mistake is corrected in one place",
            "There is only one list, so there is nothing to compare",
          ],
        },
      ],
    },
  },
  "b2.1.limits.limits": {
    title: "How much credit is too much?",
    text: "Set a limit for the client, the company and the zone. Then send orders, and see which ones pass. The numbers are made up for this model.",
    show: {
      type: "checkpoint",
      rules: ["An order passes when no debt goes above its limit"],
      limits: [
        { title: "Client", values: [50, 100, 200], start: 1 },
        { title: "Company", values: [500, 1000, 2000], start: 0 },
        { title: "Zone", values: [1000, 1500, 2000], start: 1 },
      ],
      requests: [
        {
          title: "A small order",
          passes: true,
          yes: "With this order all three debts stay far below their limits. It goes on by itself.",
        },
        {
          title: "A client with old debts",
          amounts: [150, 450, 800],
          yes: "The client owes a lot, but not more than you allow. The order goes on.",
          no: "This client already owes a lot. With this order the debt would be above the client’s limit.",
        },
        {
          title: "A very large order",
          amounts: [40, 900, 950],
          yes: "It is a lot for the company, but it is still within the limit.",
          no: "The client may have this much credit. For the company all debts together would be too high.",
        },
        {
          title: "One more in the same zone",
          amounts: [40, 450, 1900],
          yes: "This zone owes a lot already, but your limit still has room for it.",
          no: "Client and company are fine. But in this zone too much is unpaid already.",
        },
      ],
    },
  },
  "b2.2.sync.bridge": {
    title: "Two systems, one truth",
    text: "A shop in Laravel and an ERP in Odoo both hold products, orders and customers. Follow a change from one side to the other, and back.",
    show: {
      type: "flow-line",
      travels: "A change",
      loop: true,
      stations: [
        {
          title: "The shop",
          text: "A customer orders something. At this moment only the shop, made with Laravel, knows about it.",
        },
        {
          title: "To the ERP",
          text: "The bridge carries the order over, and the customer too, if the ERP does not know them yet.",
        },
        {
          title: "Odoo",
          text: "Now the company works with the order. And somebody changes a product here.",
        },
        {
          title: "Back to the shop",
          text: "The bridge carries the product back. Both sides say the same again.",
        },
      ],
    },
  },
};
