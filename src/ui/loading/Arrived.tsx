import { useEffect } from "react";
import { tell, type Part } from "@/store/loading";

/** Stands beside something that has to be loaded, and tells when it is there. */
export function Arrived({ part }: { part: Part }) {
  useEffect(() => tell(part), [part]);
  return null;
}
