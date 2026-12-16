import { ViewTransition, type ReactNode } from "react";

/** Wraps a page that has a skeleton (loading.tsx): the skeleton melts into it instead of blinking out. Styles: motion.css, "Skeleton handoff". */
export function Handoff({ children, skeleton = false }: { children: ReactNode; skeleton?: boolean }) {
  return skeleton
    ? <ViewTransition exit="skel-out" default="none">{children}</ViewTransition>
    : <ViewTransition enter="page-in" default="none">{children}</ViewTransition>;
}
