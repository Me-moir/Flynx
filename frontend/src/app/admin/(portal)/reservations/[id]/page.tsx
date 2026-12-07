"use client";

import { useParams } from "next/navigation";
import { ReservationConsole } from "@/components/portal/reservation-console";

export default function AdminReservationPage() {
  const { id } = useParams<{ id: string }>();
  return <ReservationConsole id={id} admin basePath="/admin/reservations" />;
}
