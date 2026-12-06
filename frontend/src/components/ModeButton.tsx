import { Moon, Sun } from "lucide-react";
import { setMode, useMode } from "../lib/mode";
import { Button } from "./Button";

/** Switches between light and dark mode (MODE-1). It names the mode it switches to. */
export function ModeButton() {
  const mode = useMode();
  const next = mode === "dark" ? "light" : "dark";
  return (
    <Button variant="quiet" icon={next === "dark" ? Moon : Sun} onClick={() => setMode(next)}>
      {next === "dark" ? "Dark mode" : "Light mode"}
    </Button>
  );
}
