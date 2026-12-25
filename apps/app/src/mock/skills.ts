// Lessons and questions written by hand. Replace them with a route that has Sarvam write them.

export type SkillQuestion = {
  question: string;
  options: [string, string, string, string];
  /** The position of the right option. */
  answer: number;
  why: string;
};

export type Skill = {
  id: string;
  name: string;
  summary: string;
  title: string;
  /** Words between backticks are shown as code. */
  problem: { title: string; text: string };
  fix: { title: string; text: string };
  /** `inner` lines are indented and coloured. */
  example: { note: string; lines: Array<{ text: string; inner?: true }> };
  questions: Array<SkillQuestion>;
};

const PRIMER = "2 min primer + 4 quiz cards";

export const SKILLS: Array<Skill> = [
  {
    id: "react",
    name: "React & UI Architecture",
    summary: PRIMER,
    title: "Keep Expensive Child Trees Stable Across Re-renders",
    problem: {
      title: "Why parents trigger slowdowns",
      text: "Holding fast-changing state (timers, scroll offsets) high in the tree forces every nested child component below it to re-run.",
    },
    fix: {
      title: "The clean composition fix",
      text: "Colocate state in a leaf component or pass heavy children via `children` props so React keeps their references unchanged.",
    },
    example: {
      note: "// Parent owns layout, child stays cached",
      lines: [
        { text: "<ScrollWrapper>" },
        { text: "<HeavyFeedList />", inner: true },
        { text: "</ScrollWrapper>" },
      ],
    },
    questions: [
      {
        question: "What happens by default to the components inside a parent when its state changes?",
        options: [
          "Only the ones with new props re-run",
          "They all re-run",
          "None of them re-run",
          "They are removed and mounted again",
        ],
        answer: 1,
        why: "New props are not needed for a child to re-run.",
      },
      {
        question:
          "Which pattern best prevents a React parent re-render from rebuilding an expensive child tree?",
        options: [
          "Store derived values in localStorage",
          "Colocate state & pass children as props",
          "Sync every field via useEffect",
          "Force key increments on mount",
        ],
        answer: 1,
        why: "That decouples state cleanly.",
      },
      {
        question: "Where should the state of a ticking timer live?",
        options: [
          "In the root component",
          "In a context around the whole app",
          "In the props of every screen",
          "In the small component that shows it",
        ],
        answer: 3,
        why: "Then each tick only re-runs that small component.",
      },
      {
        question: "Why does passing a heavy list as children help?",
        options: [
          "Its element is made outside the wrapper, so it stays the same",
          "React never renders children",
          "Children are drawn on another thread",
          "It makes the list shorter",
        ],
        answer: 0,
        why: "React skips an element that has not changed.",
      },
    ],
  },
  {
    id: "system-design",
    name: "System Design",
    summary: PRIMER,
    title: "Make Retries Safe With Idempotency Keys",
    problem: {
      title: "Why retries charge twice",
      text: "A request can succeed while its reply gets lost. The client sees a timeout, tries again, and the server does the same work a second time.",
    },
    fix: {
      title: "One key for each intent",
      text: "The client makes a `key` once per tap and sends it with every attempt. The server saves the key with the result, and repeats that result when it sees the key again.",
    },
    example: {
      note: "// Same key, so it counts once",
      lines: [
        { text: "POST /payments" },
        { text: "key: 7f3a, amount: 20", inner: true },
        { text: "POST /payments (retry)" },
        { text: "key: 7f3a, amount: 20", inner: true },
      ],
    },
    questions: [
      {
        question: "A payment request times out. What does the client know for sure?",
        options: [
          "The payment failed",
          "The payment went through",
          "The server is down",
          "Nothing about whether it was paid",
        ],
        answer: 3,
        why: "The work may be done even when the reply is lost.",
      },
      {
        question: "When should the client make the idempotency key?",
        options: [
          "Again for every attempt",
          "Once per tap, before the first attempt",
          "After the server replies",
          "Once a day",
        ],
        answer: 1,
        why: "Every attempt for one tap must carry the same key.",
      },
      {
        question: "How does a database stop two requests with one key from both counting?",
        options: [
          "A unique constraint on the key",
          "A longer timeout",
          "A bigger server",
          "A cache in the client",
        ],
        answer: 0,
        why: "Only one row with that key can be saved.",
      },
      {
        question: "Which request is safe to repeat without a key?",
        options: ["Add 10 coins", "Send an email", "Set the name to Asha", "Create an order"],
        answer: 2,
        why: "Setting the same value twice changes nothing more.",
      },
    ],
  },
  {
    id: "ai",
    name: "AI & Engineering",
    summary: PRIMER,
    title: "Treat a Model's Answer as Untrusted Input",
    problem: {
      title: "Why good demos break",
      text: "A language model writes likely text, not checked facts. It can leave out a field, invent a value or sound sure while it is wrong.",
    },
    fix: {
      title: "Ask for a shape, then check it",
      text: "Ask for JSON that follows a `schema`, check every reply against it in code, and retry or fall back when the check fails.",
    },
    example: {
      note: "// Check first, use later",
      lines: [
        { text: "reply = ask(model, schema)" },
        { text: "if (!valid(reply))", inner: true },
        { text: "retry or fall back", inner: true },
        { text: "save(reply)" },
      ],
    },
    questions: [
      {
        question: "What does a language model do at each step?",
        options: [
          "Looks up a fact in a database",
          "Picks a likely next token",
          "Runs your code",
          "Checks its last answer",
        ],
        answer: 1,
        why: "Likely text is often right, but nothing checks it.",
      },
      {
        question: "The JSON matches your schema. What is still not certain?",
        options: [
          "That the fields exist",
          "That the types are right",
          "That the values are true",
          "That it can be parsed",
        ],
        answer: 2,
        why: "A schema checks the shape and not the facts.",
      },
      {
        question: "Where should an app keep the key for its AI provider?",
        options: ["On its server", "In the app's code", "In a public variable", "In the prompt"],
        answer: 0,
        why: "Anything inside an app can be read by its users.",
      },
      {
        question: "You changed a prompt. What is the best way to know that it got better?",
        options: [
          "Read one reply",
          "Ask the model if it is better",
          "Make the prompt longer",
          "Run it on a fixed set of examples",
        ],
        answer: 3,
        why: "The same examples make both versions comparable.",
      },
    ],
  },
  {
    id: "typescript",
    name: "TypeScript",
    summary: PRIMER,
    title: "Make Impossible States Impossible to Write",
    problem: {
      title: "Why optional fields hide bugs",
      text: "A type with `loading`, `data` and `error` as separate optional fields also allows all three at once, so every screen has to guess what that means.",
    },
    fix: {
      title: "One union, one shared field",
      text: "Write one type for each state and give them all a `status` field. After you check it, TypeScript knows exactly which other fields exist.",
    },
    example: {
      note: "// Data exists only when it is ready",
      lines: [
        { text: "type State =" },
        { text: '| { status: "loading" }', inner: true },
        { text: '| { status: "ready"; data: User }', inner: true },
      ],
    },
    questions: [
      {
        question:
          "What do you call a union whose members share a field with a different fixed value in each?",
        options: ["A generic type", "An intersection type", "A discriminated union", "A mapped type"],
        answer: 2,
        why: "The shared field tells the members apart.",
      },
      {
        question: "What does TypeScript do after you check state.status?",
        options: [
          "It narrows the type to the matching member",
          "It changes the value",
          "It throws when the check fails",
          "It turns the type into any",
        ],
        answer: 0,
        why: "Inside the check, only that member's fields are left.",
      },
      {
        question: "Which type is the safest for a value you have not checked yet?",
        options: ["any", "unknown", "object", "never"],
        answer: 1,
        why: "You have to check an unknown value before you use it.",
      },
      {
        question: "What is left of your types when the program runs?",
        options: ["All of them", "Only the unions", "Only the exported ones", "None, they are removed"],
        answer: 3,
        why: "Data from outside still needs a check in code.",
      },
    ],
  },
  {
    id: "chapter",
    name: "Chapter Comprehension",
    summary: "Quick recap + 4 quiz cards",
    title: "Pride and Prejudice, Chapter 1 in Two Minutes",
    problem: {
      title: "What Mrs. Bennet wants",
      text: "Netherfield Park is let at last to Mr. Bingley, a single man with four or five thousand a year. She wants him to marry one of her five daughters.",
    },
    fix: {
      title: "How Mr. Bennet answers",
      text: "She needs her husband to visit first. He teases her, says she may go without him, and praises Lizzy for being quicker than her sisters.",
    },
    example: {
      note: "The most famous first line",
      lines: [
        { text: "It is a truth universally" },
        { text: "acknowledged, that a single man" },
        { text: "in possession of a good fortune," },
        { text: "must be in want of a wife." },
      ],
    },
    questions: [
      {
        question: "Who has taken Netherfield Park?",
        options: ["Mr. Darcy", "Sir William Lucas", "Mr. Bingley", "Mrs. Long"],
        answer: 2,
        why: "Mrs. Bennet heard about him from Mrs. Long.",
      },
      {
        question: "Why is Mrs. Bennet so pleased about the new neighbour?",
        options: [
          "He might marry one of her daughters",
          "He is an old friend",
          "He wants to buy her house",
          "He will teach her daughters",
        ],
        answer: 0,
        why: "He is rich and single, and she has five daughters.",
      },
      {
        question: "What does she ask her husband to do?",
        options: ["Write a letter", "Move to London", "Hold a ball", "Visit the newcomer"],
        answer: 3,
        why: "The family cannot call on him until Mr. Bennet has.",
      },
      {
        question: "Which daughter does Mr. Bennet praise for her quickness?",
        options: ["Jane", "Lizzy", "Lydia", "Mary"],
        answer: 1,
        why: "He says she is quicker than her sisters.",
      },
    ],
  },
];

/** The recap and quiz for the chapter in rome.ts. Opened from the reader, so it is not in the list above. */
const ROME_RECAP: Skill = {
  id: "rome",
  name: "All Roads Return to Rome",
  summary: PRIMER,
  title: "All Roads Return to Rome in Two Minutes",
  problem: {
    title: "What the meme says",
    text: "Every road on the map ends at the same dot, and a rabbit points at his watch. Whatever you choose, you end up where you always do.",
  },
  fix: {
    title: "What the roads say",
    text: "Rome became the centre because people laid the stones. A habit is a road too, so build another one and walk it often.",
  },
  example: {
    note: "The dates to remember",
    lines: [
      { text: "312 BC: the Appian Way" },
      { text: "20 BC: the Golden Milestone" },
      { text: "1175: Alain de Lille" },
      { text: "2025: the rabbit" },
    ],
  },
  questions: [
    {
      question: "What does the meme mean?",
      options: [
        "Rome is easy to reach",
        "Whatever you choose, you end up in the same place",
        "Old maps are wrong",
        "You should travel more",
      ],
      answer: 1,
      why: "Different roads, same dot.",
    },
    {
      question: "What was the Milliarium Aureum?",
      options: ["A Roman coin", "A road to the south", "A poem from 1175", "A monument in the Roman Forum"],
      answer: 3,
      why: "Distances across the empire were measured from it.",
    },
    {
      question: "Where does the rabbit with the watch come from?",
      options: ["Alice in Wonderland", "A Roman myth", "A map of the empire", "A French poem"],
      answer: 0,
      why: "He is the White Rabbit, who is always running late.",
    },
    {
      question: "What does the chapter suggest you do about a habit?",
      options: [
        "Argue with yourself every evening",
        "Wait until it goes away",
        "Build another road and walk it often",
        "Delete every app",
      ],
      answer: 2,
      why: "A road that is used gets easier to walk.",
    },
  ],
};

export const findSkill = (id: string) => [...SKILLS, ROME_RECAP].find((skill) => skill.id === id);
