"use client";

import { useParams } from "next/navigation";
import { AircraftEditor } from "@/components/portal/aircraft-editor";

export default function AdminAircraftDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <AircraftEditor id={id} admin basePath="/admin/aircraft" crewPath="/admin/crew" />;
}
