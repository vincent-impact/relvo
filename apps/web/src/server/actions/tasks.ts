"use server";

import {
  type AnswerTaskDecisionInput,
  type CreateTaskInput,
  type UpdateTaskInput,
  answerTaskDecision,
  completeTask,
  createTask,
  deleteTask,
  joursDeTaches,
  reopenTask,
  updateTask,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";

// Server Actions Tasks (M3.9).

function revalidateTasks() {
  revalidatePath("/");
  revalidatePath("/fil");
  revalidatePath("/calendrier");
  revalidatePath("/sujets/[id]", "page"); // onglet Tâches de la fiche Sujet
  revalidateTenantData();
}

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Les jours qui portent une tâche ouverte, entre deux jours inclus : les points
 * du calendrier d'une feuille de tâche (M38.3). Une lecture — rien à invalider.
 */
export async function joursDeTachesAction(du: string, au: string) {
  if (!JOUR.test(du) || !JOUR.test(au)) {
    return { ok: false as const, message: "Jours illisibles." };
  }
  return domainAction((db) => joursDeTaches(db, { du, au }));
}

export async function createTaskAction(input: CreateTaskInput) {
  const result = await domainAction((db) => createTask(db, input));
  if (result.ok) revalidateTasks();
  return result;
}

export async function updateTaskAction(id: string, input: UpdateTaskInput) {
  const result = await domainAction((db) => updateTask(db, id, input));
  if (result.ok) revalidateTasks();
  return result;
}

export async function completeTaskAction(id: string) {
  const result = await domainAction((db) => completeTask(db, id));
  if (result.ok) revalidateTasks();
  return result;
}

export async function reopenTaskAction(id: string) {
  const result = await domainAction((db) => reopenTask(db, id));
  if (result.ok) revalidateTasks();
  return result;
}

export async function deleteTaskAction(id: string) {
  const result = await domainAction((db) => deleteTask(db, id));
  if (result.ok) revalidateTasks();
  return result;
}

/**
 * Répond à une décision portée par une tâche (05 §3.1) — depuis le formulaire
 * de la conversation. Journalisé par le domaine ; « Changer » repasse ici.
 */
export async function answerTaskDecisionAction(input: AnswerTaskDecisionInput) {
  const result = await domainAction((db) => answerTaskDecision(db, input));
  if (result.ok) {
    revalidateTasks();
    revalidatePath("/conversations/[id]", "page");
  }
  return result;
}
