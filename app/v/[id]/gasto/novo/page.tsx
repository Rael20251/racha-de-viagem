"use client";

import { useParams } from "next/navigation";
import { ExpenseForm } from "@/components/expense-form";
import { Loading, TripNotFound } from "@/components/states";
import { useTrip } from "@/hooks/use-trip";

export default function NewExpense() {
  const { id } = useParams<{ id: string }>();
  const { loading, trip, meId } = useTrip(id);
  if (loading) return <Loading />;
  if (!trip) return <TripNotFound />;
  return <ExpenseForm trip={trip} meId={meId} />;
}
