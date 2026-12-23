"use server";

import {
  type AnswerTaskDecisionInput,
  type CreateTaskInput,
  type UpdateTaskInput,
  activitesPourUneTache,
  answerTaskDecision,
  completeTask,
  createTask,
  deleteTask,
  joursDeTaches,
  loadFolderTree,
  reopenTask,
  restoreTask,
  updateTask,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";
import { sujetDeTache } from "@/server/sujet-de-tache";

// Server Actions Tasks (M3.9).

function revalidateTasks() {
  revalidatePath("/");
  revalidatePath("/fil");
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ce que « Nouvelle tâche » montre en s'ouvrant (M38.4) : les activités du
 * compte, la dernière utilisée, et — ouverte depuis un sujet — ce sujet tel
 * que sa pastille le dit. Une lecture — rien à invalider.
 */
export async function preparerNouvelleTacheAction(subjectId?: string | null) {
  if (subjectId && !UUID.test(subjectId)) {
    return { ok: false as const, message: "Sujet illisible." };
  }
  return domainAction(async (db) => {
    const [proposees, sujet, tree] = await Promise.all([
      activitesPourUneTache(db),
      subjectId
        ? db.subject.findFirst({
            where: { id: subjectId },
            select: {
              id: true,
              reference: true,
              title: true,
              folderId: true,
              activityId: true,
            },
          })
        : null,
      loadFolderTree(db),
    ]);
    return { ...proposees, sujet: sujet ? sujetDeTache(tree, sujet) : null };
  });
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

/** « Annuler », sur le bandeau d'une suppression : la tâche revient telle qu'elle était. */
export async function restoreTaskAction(id: string) {
  const result = await domainAction((db) => restoreTask(db, id));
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
