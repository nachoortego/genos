import { redirect } from "next/navigation";

// La recomendación pasó a ser la pestaña principal del campo.
export default async function RecomendacionRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/campos/${id}`);
}
