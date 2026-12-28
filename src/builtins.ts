import { CHECKBOX_TOKEN } from "./tokens";

export interface BuiltinCategory {
  name: string;
  aliases: readonly string[];
  /** Words for the category as a whole, then words for each sub-category. */
  words: string;
  subcategories: Readonly<Record<string, string>>;
}

export const BUILTIN_CATEGORIES: readonly BuiltinCategory[] = [
  {
    name: "To-do lists",
    aliases: ["to-do", "todo", "todos", "to-dos", "todo lists", "todolists", "tasks"],
    words: `${CHECKBOX_TOKEN} ${CHECKBOX_TOKEN} todo task checklist remember remind reminder forget list`,
    subcategories: {
      Shopping:
        "buy shop shopping grocery groceries supermarket store milk bread eggs butter cheese coffee fruit vegetables pasta order pick toothpaste detergent",
      "Calls and messages":
        "call phone ring text message email reply write answer voicemail contact send",
      Errands:
        "errand pick drop collect return parcel package post office dry cleaner library pharmacy print",
      Tasks: `${CHECKBOX_TOKEN} finish todo task checklist remember remind sort prepare`,
    },
  },
  {
    name: "Finance",
    aliases: ["finances", "money"],
    words: "money finance financial bank cost price euro dollar pound eur usd gbp paid pay payment",
    subcategories: {
      "Bills and invoices":
        "bill invoice pay payment due overdue receipt subscription renewal charge utility",
      "Budget and savings":
        "budget saving savings spend spending expense income monthly emergency fund account balance",
      Investments:
        "invest investment stock share etf fund portfolio dividend bond crypto broker pension market",
      Taxes: "tax taxes vat deduction accountant fiscal return declaration irs refund",
    },
  },
  {
    name: "Home",
    aliases: ["house", "household"],
    words: "home house apartment flat room kitchen bathroom bedroom living landlord neighbour neighbor",
    subcategories: {
      Repairs:
        "repair fix broken leak leaking plumber electrician boiler tap drill screw paint wall door window roof",
      Cleaning: "clean cleaning laundry wash vacuum dust dishes tidy declutter trash bin mop",
      Cooking:
        "recipe cook cooking bake oven dinner lunch breakfast ingredient flour sauce simmer tablespoon teaspoon",
      Garden: "garden plant water soil seed lawn mow tree flower prune compost balcony",
      Furniture: "furniture sofa couch table chair shelf lamp desk mattress ikea rug wardrobe",
    },
  },
  {
    name: "Life",
    aliases: ["personal"],
    words: "life personal family friend feel feeling happy love birthday weekend holiday dream",
    subcategories: {
      Health:
        "health doctor dentist appointment medicine gym workout run running sleep diet vitamin therapy headache weight",
      Travel:
        "travel trip flight hotel airport passport visa train ticket itinerary luggage beach booking vacation holiday",
      "Family and friends":
        "family friend mum mom dad parent sister brother kid child birthday gift present party wedding dinner visit",
      "Books and media":
        "book read reading movie film watch series podcast album song music author novel game",
      "Ideas and journal":
        "idea journal diary thought feel feeling grateful gratitude reflection dream goal habit quote",
    },
  },
  {
    name: "Work",
    aliases: ["job", "office"],
    words: "work job client customer project colleague team manager boss office company business",
    subcategories: {
      Meetings:
        "meeting agenda standup sync minutes attendee call calendar retro kickoff slides presentation workshop",
      Projects:
        "project deadline milestone deliverable roadmap launch release scope sprint plan proposal stakeholder",
      Engineering:
        "code bug deploy deployment server api database test review pull request branch merge kubernetes docker incident log",
      Career:
        "career interview resume cv salary raise promotion hiring recruiter candidate performance review onboarding",
    },
  },
];

export function findBuiltin(name: string): BuiltinCategory | undefined {
  const key = name.trim().toLowerCase();
  return BUILTIN_CATEGORIES.find(
    (category) =>
      category.name.toLowerCase() === key || category.aliases.includes(key),
  );
}
