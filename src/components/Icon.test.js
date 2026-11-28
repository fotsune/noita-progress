import { fireEvent, render, screen } from "@testing-library/react";

import Icon from "./Icon";
import IconTable from "./IconTable";

const perk = {
  id: "CRITICAL_HIT",
  name: "Critical Hit +",
  description: "You get more critical hits",
  image_path: "img/longleg.png",
  background_path: null,
  wiki_url: "https://noita.wiki.gg/wiki/Critical_Hit_+",
};

afterEach(() => {
  jest.restoreAllMocks();
});

test("opens the wiki page when select mode is off", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const onToggle = jest.fn();

  render(<Icon prefix="Perks" icon={perk} onToggle={onToggle} />);
  fireEvent.click(screen.getByAltText(perk.name));

  expect(open).toHaveBeenCalledWith(perk.wiki_url, "_blank");
  expect(onToggle).not.toHaveBeenCalled();
});

test("marks the perk instead of leaving the page in select mode", () => {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  const onToggle = jest.fn();

  render(
    <Icon prefix="Perks" icon={perk} selectMode onToggle={onToggle} />
  );
  fireEvent.click(screen.getByAltText(perk.name));

  expect(onToggle).toHaveBeenCalledWith(perk.id);
  expect(open).not.toHaveBeenCalled();
});

test("hides uncollected perks while spoilers are off", () => {
  const { container } = render(
    <IconTable
      name="Perks"
      icons={[perk]}
      columns={1}
      collected={new Set()}
      spoilers={false}
    />
  );

  expect(container.querySelector('[data-hidden="true"]')).not.toBeNull();
});

test("shows every perk when spoilers are on", () => {
  const { container } = render(
    <IconTable
      name="Perks"
      icons={[perk]}
      columns={1}
      collected={new Set()}
      spoilers
    />
  );

  expect(container.querySelector("[data-hidden]")).toBeNull();
});

test("counts the collected perks in the header", () => {
  render(
    <IconTable
      name="Perks"
      icons={[perk, { ...perk, id: "OTHER", name: "Other" }]}
      columns={2}
      collected={new Set([perk.id])}
      spoilers
    />
  );

  expect(screen.getByText("Perks - 50%")).toBeInTheDocument();
  expect(screen.getByText("1/2")).toBeInTheDocument();
});
