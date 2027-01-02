export interface Encounter {
  id: string;
  date: string;
}
export function mountJourney(
  root: HTMLElement,
  pop: HTMLDialogElement,
  data: { id: string; name: string; url: string }[],
  rows: Encounter[],
  collect: () => void,
  guest: boolean,
  trial: boolean,
): {
  update(rows: Encounter[]): void;
  reward(n: number): void;
  destroy(): void;
};
