import type { Metadata } from "next";
import { RobotLine } from "./_parts/RobotLine";

export const metadata: Metadata = { title: "The robots" };

export default function RobotsPage() {
  return (
    <main className="relative h-dvh overflow-hidden">
      <h1 className="sr-only">The robots</h1>
      <RobotLine />
    </main>
  );
}
