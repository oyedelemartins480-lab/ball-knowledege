import { Suspense } from "react";
import { googleOn } from "@/lib/google";
import { Find } from "./Find";
export const metadata = { title: "Sign in" };
export default function Page() { return <Suspense><Find googleOn={googleOn()} /></Suspense>; }
