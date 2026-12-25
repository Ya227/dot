import React from "react";

import { features } from "../../brojs";

const ChatIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
    <path d="M8 9h8M8 13h5" />
  </svg>
);

const HabitsIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 4h14v16H5z" />
    <path d="m8 9 2 2 5-5M8 16h8" />
  </svg>
);

const BoardIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M8 9h3v6H8zM15 8h2M15 12h2M15 16h2" />
  </svg>
);

const cards = [
  [
    features.chat,
    ChatIcon,
    "Превращайте мечты в планы",
    "Расскажите о своей мечте ИИ-помощнику. Он поможет разбить большую цель на понятные этапы и конкретные задачи.",
  ],
  [
    features.chat,
    HabitsIcon,
    "Обсуждайте и корректируйте",
    "Общайтесь с ИИ, уточняйте детали, задавайте вопросы и меняйте предложенный план под свои возможности.",
  ],
  [
    features.board,
    BoardIcon,
    "Следите за движением к мечте",
    "Храните свои цели, работайте с задачами, отслеживайте прогресс и создавайте доску мечты с вдохновляющими материалами.",
  ],
] as const;

export const featuresList = cards
  .filter(([enabled]) => enabled)
  .map(([, icon, title, text]) => [icon, title, text] as const);
