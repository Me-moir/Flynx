"use client";

import { useParams } from "next/navigation";
import { ReservationConsole } from "@/components/portal/reservation-console";

export default function OwnerReservationPage() {
  const { id } = useParams<{ id: string }>();
  return <ReservationConsole id={id} basePath="/owner/reservations" />;
}
