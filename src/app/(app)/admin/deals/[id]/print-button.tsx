"use client";

import { Printer } from "lucide-react";
import { buttonClass } from "@/components/ui/button";

/** The browser's own print sheet, which also saves a PDF. */
export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className={`${buttonClass("secondary")} print:hidden`}><Printer className="size-4" aria-hidden /> Print or save as PDF</button>;
}
