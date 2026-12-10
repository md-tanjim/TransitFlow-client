import OperatorShell from "@/components/layout/operator-shell";

export default async function OperatorLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ operatorId: string }>;
}>) {
  const { operatorId } = await params;
  return <OperatorShell operatorId={operatorId}>{children}</OperatorShell>;
}
