import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CodeInput } from "./CodeInput";

function Harness({ onChange = () => {} }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <>
      <CodeInput label="Code" value={value} onChange={(v) => { setValue(v); onChange(v); }} />
      <output>{value}</output>
    </>
  );
}

const boxes = () => screen.getAllByRole("textbox");

describe("CodeInput", () => {
  it("affiche 6 cases", () => {
    render(<Harness />);
    expect(boxes()).toHaveLength(6);
  });

  it("met en majuscules, ignore les symboles et avance automatiquement", async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("a-7b!");
    expect(document.querySelector("output")).toHaveTextContent("A7B");
    expect(boxes()[3]).toHaveFocus();
  });

  it("accepte le collage du code complet", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.paste(boxes()[0], { clipboardData: { getData: () => " uf4-v6a " } });
    expect(onChange).toHaveBeenLastCalledWith("UF4V6A");
  });

  it("efface avec Retour arrière et revient à la case précédente", async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("AB");
    await userEvent.keyboard("{Backspace}");
    expect(document.querySelector("output")).toHaveTextContent(/^A$/);
    expect(boxes()[1]).toHaveFocus(); // la case du « B » effacé, prête à être ressaisie
  });
});
