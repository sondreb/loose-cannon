import {
  WIRE_REWARDS,
  type DialogueState,
  type WirePropId,
  type WireStage,
} from "@loose-cannon/shared";

interface WireScene {
  caller: "June Cash" | "Sal Cash";
  line: string;
  aside?: { question: string; answer: string };
  accept: string;
  next: Exclude<WireStage, "ringing">;
  title: string;
  body: string;
}

const { mail, pier } = WIRE_REWARDS;

export const WIRE_SCENES: Record<WirePropId, WireScene> = {
  wire_start: {
    caller: "June Cash",
    line: "I buried my husband Tuesday. Wednesday the bastard called me collect. Now the cops say I killed him. The motel on Sunset Mile tapes every call. Get to the payphone before checkout.",
    aside: {
      question: "You accepted the charges?",
      answer: "I missed his voice. Then he asked me to water his tomatoes. Get that tape from the motel phone on Sunset Mile.",
    },
    accept: "I'll get the tape.",
    next: "motel",
    title: "The Dead Line · Collect call",
    body: "Find the motel phone on Sunset Mile. Open the map to pick your route.",
  },
  wire_motel: {
    caller: "Sal Cash",
    line: "Yeah, it's the deceased. Tape's under the phone. Side A is me framing June. Side B is our wedding. Mail it to her lawyer and I go down. Hide it in my crate at Breakwater and I pay cash.",
    aside: {
      question: "Who the hell did we bury?",
      answer: `Six bags of cement in my best suit. June bought the good mahogany, too. Take the tape. Her lawyer pays $${mail.cash} for it. My crate on the pier pays $${pier.cash}.`,
    },
    accept: "Take the tape. Decide at the drop.",
    next: "drop",
    title: "The Dead Line · Side A",
    body: `Choose one drop. Sunset mailbox · $${mail.cash}, +${mail.rep} rep. Breakwater crate · $${pier.cash}, +${pier.heat} heat in the war zone.`,
  },
  wire_mail: {
    caller: "June Cash",
    line: "My lawyer's got the only key to that mailbox. Send him both sides. I want the jury to hear what that prick promised in front of my mother.",
    aside: {
      question: "What did he promise?",
      answer: "To love, honor and obey. Then he leaned in and whispered, ‘Your sister’s got my trousers.’ I’ve been waiting nineteen years to play that part.",
    },
    accept: `Post the tape · $${mail.cash} / +${mail.rep} rep`,
    next: "mail",
    title: "The Dead Line · Till death",
    body: "June walks free. The judge issues a warrant for Sal's resurrection.",
  },
  wire_pier: {
    caller: "Sal Cash",
    line: "Cash under the false bottom. Leave the tape and get the hell off the pier. The cops have your plate. June? At least she'll get three meals a day.",
    aside: {
      question: "Nineteen years. You ever love her?",
      answer: "Every Tuesday I took her dancing. Even when my knees went. Christ, I picked a lousy day to die.",
    },
    accept: `Sell out June · $${pier.cash} / +${pier.heat} heat`,
    next: "pier",
    title: "The Dead Line · Side B",
    body: "Sal stays dead. June gets life. Six months later, a bouquet arrives from a man who signs it RIP.",
  },
};

export function wireDialogue(id: WirePropId, heardAside = false): DialogueState {
  const scene = WIRE_SCENES[id];
  const choices: DialogueState["choices"] = [
    { id, label: scene.accept, tone: "business" },
  ];
  if (scene.aside && !heardAside) {
    choices.push({ id: "wire_ask", label: scene.aside.question, tone: "insult" });
  }
  choices.push({ id: "bye", label: "Walk away.", tone: "smooth" });
  return {
    npcId: id,
    npcName: scene.caller,
    gender: scene.caller === "June Cash" ? "female" : "male",
    text: heardAside && scene.aside ? scene.aside.answer : scene.line,
    choices,
  };
}
