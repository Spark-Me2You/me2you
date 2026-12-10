/**
 * Bounty question bank.
 * One is picked at random for each wanted poster; the hunter asks it in person.
 * Keep them lowercase, friendly and answerable in a sentence. Ids are stored
 * on each bounty, so don't reuse an id for a different question.
 */

export interface BountyQuestion {
  id: string;
  text: string;
}

export const QUESTION_BANK: readonly BountyQuestion[] = [
  { id: "q01", text: "what's the best thing you've eaten this week?" },
  { id: "q02", text: "what song have you had on repeat lately?" },
  { id: "q03", text: "if you could teleport anywhere right now, where would you go?" },
  { id: "q04", text: "what's a skill you'd love to learn?" },
  { id: "q05", text: "what was your favorite cartoon growing up?" },
  { id: "q06", text: "what's the last thing that made you laugh out loud?" },
  { id: "q07", text: "what's your go-to order at a coffee shop?" },
  { id: "q08", text: "what's a movie you could watch a hundred times?" },
  { id: "q09", text: "what's your hidden talent?" },
  { id: "q10", text: "if you had a theme song, what would it be?" },
  { id: "q11", text: "what's the weirdest food you actually like?" },
  { id: "q12", text: "what's something on your bucket list?" },
  { id: "q13", text: "cats, dogs, or something stranger?" },
  { id: "q14", text: "what's the best advice anyone's given you?" },
  { id: "q15", text: "what would your dream job be if money didn't matter?" },
  { id: "q16", text: "what's a hobby you've picked up recently?" },
  { id: "q17", text: "what's your favorite place on campus?" },
  { id: "q18", text: "what's the most underrated snack?" },
  { id: "q19", text: "if you could have dinner with anyone, who would it be?" },
  { id: "q20", text: "what's a book, show or podcast you'd recommend?" },
  { id: "q21", text: "what superpower would you pick?" },
  { id: "q22", text: "what's your favorite season, and why?" },
  { id: "q23", text: "what's the best concert or show you've been to?" },
  { id: "q24", text: "morning person or night owl?" },
  { id: "q25", text: "what's a small thing that always makes your day better?" },
  { id: "q26", text: "what's your comfort food?" },
  { id: "q27", text: "what's the most spontaneous thing you've ever done?" },
  { id: "q28", text: "what emoji do you use the most?" },
  { id: "q29", text: "what's a fun fact about your hometown?" },
  { id: "q30", text: "what's something you're really proud of?" },
  { id: "q31", text: "if you opened a restaurant, what would it serve?" },
  { id: "q32", text: "what's your favorite board game or video game?" },
  { id: "q33", text: "what's one thing you'd never get bored of doing?" },
  { id: "q34", text: "what's a trend you secretly love?" },
  { id: "q35", text: "what would you name a pet horse?" },
  { id: "q36", text: "what's the best gift you've ever gotten?" },
  { id: "q37", text: "what's something you believed as a kid that wasn't true?" },
  { id: "q38", text: "if you could master any instrument, which one?" },
  { id: "q39", text: "what's the last photo in your camera roll?" },
  { id: "q40", text: "what's your perfect lazy sunday?" },
];
