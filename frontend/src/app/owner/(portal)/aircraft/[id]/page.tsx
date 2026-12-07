"use client";

import { useParams } from "next/navigation";
import { AircraftEditor } from "@/components/portal/aircraft-editor";

export default function OwnerAircraftDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <AircraftEditor id={id} basePath="/owner/aircraft" crewPath="/owner/crew" />;
}
