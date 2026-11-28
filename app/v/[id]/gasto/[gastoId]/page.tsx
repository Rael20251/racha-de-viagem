"use client";

import { useParams } from "next/navigation";
import { ExpenseForm } from "@/components/expense-form";
import { Loading, TripNotFound } from "@/components/states";
import { useTrip } from "@/hooks/use-trip";

export default function EditExpense() {
  const { id, gastoId } = useParams<{ id: string; gastoId: string }>();
  const { loading, trip, meId } = useTrip(id);
  if (loading) return <Loading />;
  const expense = trip?.expenses.find((e) => e.id === gastoId);
  if (!trip || !expense) return <TripNotFound />;
  return <ExpenseForm key={expense.id} trip={trip} meId={meId} expense={expense} />;
}
