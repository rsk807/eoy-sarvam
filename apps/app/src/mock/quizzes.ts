type Question = { question: string; options: Array<string>; answer: number; why: string };

/** Sample questions for each chapter. `answer` is the position of the right option. */
export const QUIZZES: Record<string, Array<Question>> = {
  "pride-1": [
    {
      question: "Who has taken Netherfield Park?",
      options: ["Mr. Morris", "Sir William Lucas", "Mr. Bingley", "Mr. Long"],
      answer: 2,
      why: "Mrs. Bennet says a rich young man named Bingley has taken it.",
    },
    {
      question: "Why does Mrs. Bennet want her husband to visit the new neighbour?",
      options: [
        "She hopes he will marry one of their daughters",
        "She wants to buy his house",
        "He is an old friend of the family",
        "He owes them money",
      ],
      answer: 0,
      why: "She says she is thinking of his marrying one of the girls.",
    },
    {
      question: "Which daughter does Mr. Bennet prefer?",
      options: ["Jane", "Lydia", "None of them", "Lizzy"],
      answer: 3,
      why: "He says Lizzy has something more of quickness than her sisters.",
    },
    {
      question: "What does Mr. Bennet call his “old friends”?",
      options: ["His books", "His wife's nerves", "His neighbours", "His daughters"],
      answer: 1,
      why: "He jokes that he has heard about her nerves for twenty years.",
    },
  ],
  "oz-1": [
    {
      question: "Where does Dorothy live?",
      options: ["On the Kansas prairies", "In a forest", "By the sea", "In a large city"],
      answer: 0,
      why: "The chapter opens in the midst of the great Kansas prairies.",
    },
    {
      question: "What makes Dorothy laugh?",
      options: ["Uncle Henry's jokes", "The wind", "Toto", "Aunt Em's stories"],
      answer: 2,
      why: "Toto made her laugh and saved her from growing gray.",
    },
    {
      question: "Why doesn't Dorothy reach the cellar in time?",
      options: [
        "The trap door is locked",
        "She goes to get Toto from under the bed",
        "She is asleep",
        "She is out with the cows",
      ],
      answer: 1,
      why: "Toto hid under the bed, and she stopped to catch him.",
    },
    {
      question: "What does the cyclone do to the house?",
      options: [
        "It breaks it in two",
        "It buries it in dust",
        "It only takes the roof",
        "It lifts it and carries it for miles",
      ],
      answer: 3,
      why: "The house rose to the top of the cyclone and was carried miles away.",
    },
  ],
  "alice-1": [
    {
      question: "What does the White Rabbit take out of its waistcoat-pocket?",
      options: ["A key", "A watch", "A fan", "A letter"],
      answer: 1,
      why: "Alice jumps up when the Rabbit looks at its watch.",
    },
    {
      question: "What is in the marmalade jar that Alice picks up?",
      options: ["Marmalade", "A cake", "A golden key", "Nothing"],
      answer: 3,
      why: "To her great disappointment, it was empty.",
    },
    {
      question: "What does Alice check before she drinks from the bottle?",
      options: [
        "Whether it is marked “poison”",
        "Whether it is cold",
        "Whether the Rabbit is watching",
        "Whether it is full",
      ],
      answer: 0,
      why: "She looks for the word “poison” first.",
    },
    {
      question: "Why can't Alice open the little door after she shrinks?",
      options: [
        "The door has disappeared",
        "The Rabbit has locked it",
        "She left the key on the table",
        "She is still too big",
      ],
      answer: 2,
      why: "She forgot the golden key and is now too small to reach it.",
    },
  ],
  "time-1": [
    {
      question: "What does the Time Traveller say the fourth dimension is?",
      options: ["Gravity", "Light", "Thought", "Time"],
      answer: 3,
      why: "He describes three dimensions of Space, and a fourth, Time.",
    },
    {
      question: "What does he say every real body must have besides length, breadth and thickness?",
      options: ["Duration", "Weight", "Colour", "Heat"],
      answer: 0,
      why: "A cube that lasts for no time at all cannot really exist.",
    },
    {
      question: "Which example does the Medical Man give of moving up and down?",
      options: ["Ladders", "Balloons", "Birds", "Mountains"],
      answer: 1,
      why: "He answers the point about gravity with “There are balloons.”",
    },
    {
      question: "Where does the Time Traveller go at the end of the chapter?",
      options: ["To Burslem", "To his bedroom", "To his laboratory", "Out into the street"],
      answer: 2,
      why: "His slippers are heard in the long passage to his laboratory.",
    },
  ],
  "meditations-2": [
    {
      question: "How should you do every action, according to Marcus Aurelius?",
      options: [
        "As quickly as possible",
        "As if it were your last",
        "Only when others are watching",
        "Only if it brings honour",
      ],
      answer: 1,
      why: "He says to go about every action as thy last action.",
    },
    {
      question: "Which part of life can a person actually lose?",
      options: ["The past", "The future", "The present", "All of it equally"],
      answer: 2,
      why: "Nobody can lose what they do not have, and only the present is theirs.",
    },
    {
      question: "How does he describe death?",
      options: ["As a work of nature", "As a punishment", "As an accident", "As something shameful"],
      answer: 0,
      why: "He calls it a work of nature, which only a child would fear.",
    },
    {
      question: "What does he say will stay with us and guide us through life?",
      options: ["Fame", "Riches", "Pleasure", "Philosophy"],
      answer: 3,
      why: "He answers his own question with “Only one thing, philosophy.”",
    },
  ],
};
