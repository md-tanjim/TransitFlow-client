"use client";

import { createContext, useContext } from "react";

import type { MyOperatorMembership } from "@/lib/operator-api";

const OperatorMembershipContext = createContext<MyOperatorMembership | null>(null);

export function OperatorMembershipProvider({
  membership,
  children,
}: {
  membership: MyOperatorMembership;
  children: React.ReactNode;
}) {
  return (
    <OperatorMembershipContext.Provider value={membership}>
      {children}
    </OperatorMembershipContext.Provider>
  );
}

export function useOperatorMembership() {
  return useContext(OperatorMembershipContext);
}
