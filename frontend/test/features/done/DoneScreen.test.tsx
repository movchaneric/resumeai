import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUN_ID, req, runView } from "../../fixtures/runViews";
import { expectNoSeriousViolations } from "../../helpers/axe";
import { renderApp, serveRun } from "../../helpers/render";
import { server } from "../../helpers/server";

const PATH = `/runs/${RUN_ID}`;

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:test");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("Done screen", () => {
  it("shows the title, job line, scores and a green delta for a rise", async () => {
    serveRun(RUN_ID, runView("completed"));
    const { container } = renderApp(PATH);
    expect(await screen.findByRole("heading", { name: "Your tailored CV is ready" })).toBeInTheDocument();
    expect(screen.getByText("Senior Backend Engineer at Northwind Labs · one page")).toBeInTheDocument();
    expect(screen.getByText("54")).toBeInTheDocument();
    expect(screen.getByText("72")).toBeInTheDocument();
    expect(screen.getByText("+18")).toBeInTheDocument();
    expect(screen.getByText("Match Score, before and after")).toBeInTheDocument();
    expect(screen.queryByText(/kept fewer of the Changes/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    await expectNoSeriousViolations(container);
  });

  it.each([
    [60, 60, "0"],
    [60, 55, "−5"],
  ])("a delta of %s to %s shows a neutral chip %s and the explanation", async (before, after, chip) => {
    serveRun(RUN_ID, runView("completed", { score: { before, after } }));
    const { container } = renderApp(PATH);
    const caption = await screen.findByText("Match Score, before and after");
    expect(within(caption.parentElement!).getByText(chip)).toBeInTheDocument();
    expect(screen.getByText(/Your Review kept fewer of the Changes, so the score moved less\./)).toBeInTheDocument();
    await expectNoSeriousViolations(container);
  });

  it("counts the stat tiles from kept Changes and must-haves", async () => {
    const base = { rationale: "r", evidenceIds: ["b1"], requirementIds: ["r1"] };
    serveRun(
      RUN_ID,
      runView("completed", {
        changes: [
          { ...base, id: "c1", op: "replace", targetItemId: "b1", before: "a", after: "b", status: "accepted" },
          { ...base, id: "c2", op: "replace", targetItemId: "b1", before: "a", after: "b", status: "rejected" },
          { ...base, id: "c3", op: "add", parentId: "exp1", after: "x", status: "revised" },
        ],
      }),
    );
    renderApp(PATH);
    const tile = async (label: string) => (await screen.findByText(label)).parentElement!;
    expect(within(await tile("rewordings kept")).getByText("1")).toBeInTheDocument();
    expect(within(await tile("bullets added")).getByText("1")).toBeInTheDocument();
    expect(within(await tile("must-haves met")).getByText("1/1")).toBeInTheDocument();
  });

  it("links the downloads to the API, has a 'See what changed' button and shows the expiry date", async () => {
    serveRun(RUN_ID, runView("completed"));
    renderApp(PATH);
    expect(await screen.findByRole("link", { name: "Download PDF" })).toHaveAttribute("href", `/api/runs/${RUN_ID}/cv.pdf`);
    expect(screen.getByRole("link", { name: "Download PDF" })).toHaveAttribute("download");
    expect(screen.getByRole("link", { name: "Download Word" })).toHaveAttribute("href", `/api/runs/${RUN_ID}/cv.docx`);
    expect(screen.getByRole("button", { name: "See what changed" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Tailor for another job" })).toHaveAttribute("href", "/");
    expect(screen.getByText(/^Deleted automatically (in \d+ days? |today )\(.+\)$/)).toBeInTheDocument();
  });

  describe("expiry footnote", () => {
    afterEach(() => vi.useRealTimers());
    it.each([
      ["2026-12-23T12:00:00", /^Deleted automatically in 7 days \(23 Dec 2026\)$/],
      ["2026-12-17T12:00:00", /^Deleted automatically in 1 day \(.+\)$/],
      ["2026-12-16T20:00:00", /^Deleted automatically today \(.+\)$/],
    ])("expiresAt %s reads right", async (local, pattern) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-16T09:00:00"));
      serveRun(RUN_ID, runView("completed", { expiresAt: new Date(local).toISOString() }));
      renderApp(PATH);
      expect(await screen.findByText(pattern)).toBeInTheDocument();
    });
  });

  it("shows the CV with only the kept Changes' marks, read-only, and goes back to Done", async () => {
    const user = userEvent.setup();
    const base = { rationale: "r", evidenceIds: ["b1"], requirementIds: ["r1"] };
    serveRun(
      RUN_ID,
      runView("completed", {
        changes: [
          { ...base, id: "c1", op: "replace", targetItemId: "b1", before: "Built an internal tool.", after: "Built an internal tool used by 40 engineers.", status: "accepted" },
          { ...base, id: "c2", op: "replace", targetItemId: "b2", before: "Wrote reports for the team.", after: "Wrote weekly reports for 12 people.", status: "rejected" },
        ],
      }),
    );
    const { container } = renderApp(PATH);
    await user.click(await screen.findByRole("button", { name: "See what changed" }));
    const page = await screen.findByRole("article", { name: "Your CV" });
    expect(page.querySelector('[data-item-id="b1"] ins')).toHaveTextContent("Built an internal tool used by 40 engineers.");
    expect(page.querySelector('[data-item-id="b1"] del')).toHaveTextContent("Built an internal tool.");
    expect(page.querySelector('[data-item-id="b2"] ins, [data-item-id="b2"] del')).toBeNull();
    expect(within(page).queryByRole("button")).toBeNull();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    await expectNoSeriousViolations(container);
    await user.click(screen.getByRole("button", { name: "Hide what changed" }));
    expect(screen.queryByRole("article", { name: "Your CV" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Your tailored CV is ready" })).toBeInTheDocument();
  });

  it("for a CV that does not fit one page: no 'one page', the notice up front, Word first", async () => {
    serveRun(RUN_ID, runView("completed", { onePage: false }));
    const { container } = renderApp(PATH);
    expect(await screen.findByText("Senior Backend Engineer at Northwind Labs")).toBeInTheDocument();
    expect(screen.queryByText(/one page$/)).toBeNull();
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("This CV can't fit on one page with your choices.");
    expect(note).toHaveTextContent("Download it anyway as Word, or start a new Run with a shorter CV.");
    const [first, second] = screen.getAllByRole("link", { name: /^Download / });
    expect(first).toHaveTextContent("Download Word");
    expect(second).toHaveTextContent("Download PDF");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    await expectNoSeriousViolations(container);
  });

  it("downloads the file through the API and shows no error", async () => {
    const user = userEvent.setup();
    let requests = 0;
    let downloadName = "";
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      if (this.href.startsWith("blob:")) downloadName = this.download;
    });
    server.use(
      http.get(`/api/runs/${RUN_ID}/cv.pdf`, () => {
        requests += 1;
        return new HttpResponse("pdf", { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="server-name.pdf"' } });
      }),
    );
    serveRun(RUN_ID, runView("completed"));
    renderApp(PATH);
    await user.click(await screen.findByRole("link", { name: "Download PDF" }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    expect(requests).toBe(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
    expect(downloadName).toBe("server-name.pdf");
    expect(document.querySelector("a[download][href='blob:test']")).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test"), { timeout: 2000 });
  });

  it("a 409 CV_TOO_LONG shows the one-page message", async () => {
    const user = userEvent.setup();
    server.use(http.get(`/api/runs/${RUN_ID}/cv.pdf`, () => HttpResponse.json({ code: "CV_TOO_LONG", message: "too long" }, { status: 409 })));
    serveRun(RUN_ID, runView("completed"));
    const { container } = renderApp(PATH);
    await user.click(await screen.findByRole("link", { name: "Download PDF" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This CV can't fit on one page with your choices.");
    expect(alert).toHaveTextContent("Download it anyway as Word, or start a new Run with a shorter CV.");
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    await expectNoSeriousViolations(container);
  });

  it("'Delete this Run now' confirms first, deletes, then goes to Upload", async () => {
    const user = userEvent.setup();
    let deleted = 0;
    server.use(
      http.delete(`/api/runs/${RUN_ID}`, () => {
        deleted += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    serveRun(RUN_ID, runView("completed"));
    renderApp(PATH);
    await user.click(await screen.findByRole("button", { name: "Delete this Run now" }));
    await screen.findByRole("dialog", { name: "Delete this Run?" });
    expect(deleted).toBe(0);
    await user.click(screen.getByRole("button", { name: "Delete Run" }));
    expect(await screen.findByRole("heading", { name: "Tailor your CV to the job you want" })).toBeInTheDocument();
    expect(deleted).toBe(1);
  });

  describe("Requirements", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => req(`m${i}`, "unmet"));
    const mixed = [
      req("a", "met"),
      req("b", "partially_met"),
      req("c", "unmet", { confirmedGap: true }),
      req("d", "unmet"),
      req("n1", "unmet", { importance: "nice_to_have" }),
    ];

    it("shows a plain card of must-have gaps, unmet first, with the Confirmed Gap chip", async () => {
      serveRun(RUN_ID, runView("completed", { requirements: mixed }));
      const { container } = renderApp(PATH);
      const heading = await screen.findByRole("heading", { name: "3 must-haves not fully met" });
      const card = heading.parentElement!;
      expect(card).toHaveClass("bg-surface", "ring-1", "ring-line");
      const lines = within(card).getAllByRole("listitem");
      expect(lines.map((l) => l.textContent)).toEqual([
        expect.stringContaining("Requirement c"),
        expect.stringContaining("Requirement d"),
        expect.stringContaining("Requirement b"),
      ]);
      expect(within(lines[0]!).getByText("unmet")).toBeInTheDocument();
      expect(within(lines[0]!).getByText("Confirmed Gap")).toBeInTheDocument();
      expect(within(lines[2]!).getByText("partially met")).toBeInTheDocument();
      expect(within(card).queryByText(/and \d+ more/)).not.toBeInTheDocument();
      expect(screen.getByText("1/4")).toBeInTheDocument();
      expect(screen.getAllByRole("status")).toHaveLength(1);
      await expectNoSeriousViolations(container);
    });

    it("styles the gap card: bold 17px heading, divided list, chip before verdict, tall button", async () => {
      serveRun(RUN_ID, runView("completed", { requirements: [req("c", "unmet", { confirmedGap: true }), ...many(5)] }));
      renderApp(PATH);
      const heading = await screen.findByRole("heading", { name: "6 must-haves not fully met" });
      expect(heading).toHaveClass("text-[17px]", "font-bold");
      const list = within(heading.parentElement!).getByRole("list");
      expect(list).toHaveClass("divide-y", "divide-line");
      const row = within(list).getAllByRole("listitem")[0]!;
      const chip = within(row).getByText("Confirmed Gap");
      const verdict = within(row).getByText("unmet");
      expect(chip.compareDocumentPosition(verdict) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByRole("button", { name: "and 1 more" })).toHaveClass("min-h-[44px]");
      expect(verdict.closest("span.basis-full")).toHaveClass("basis-full", "sm:basis-auto");
    });

    it("uses the singular heading for one gap", async () => {
      serveRun(RUN_ID, runView("completed", { requirements: [req("a", "unmet")] }));
      renderApp(PATH);
      expect(await screen.findByRole("heading", { name: "1 must-have not fully met" })).toBeInTheDocument();
    });

    it("shows five gaps with no 'and N more', and five of ten with 'and 5 more'", async () => {
      serveRun(RUN_ID, runView("completed", { requirements: many(5) }));
      const first = renderApp(PATH);
      await screen.findByRole("heading", { name: "5 must-haves not fully met" });
      expect(screen.queryByRole("button", { name: /and \d+ more/ })).not.toBeInTheDocument();
      first.unmount();
      serveRun(RUN_ID, runView("completed", { requirements: many(10) }));
      renderApp(PATH);
      const heading = await screen.findByRole("heading", { name: "10 must-haves not fully met" });
      expect(within(heading.parentElement!).getAllByRole("listitem")).toHaveLength(5);
      expect(screen.getByRole("button", { name: "and 5 more" })).toBeInTheDocument();
    });

    it.each([
      [[req("a", "met")], "Your CV meets every Requirement."],
      [[req("a", "met"), req("n", "unmet", { importance: "nice_to_have" }), req("o", "partially_met", { importance: "nice_to_have" })], "All must-haves met. 2 nice-to-haves are not fully met."],
      [[req("n", "unmet", { importance: "nice_to_have" })], "1 nice-to-have is not fully met."],
    ])("replaces the card with one line when no must-have is unmet", async (requirements, line) => {
      serveRun(RUN_ID, runView("completed", { requirements }));
      const { container } = renderApp(PATH);
      const lineEl = await screen.findByText(line);
      expect(lineEl).toBeInTheDocument();
      expect(lineEl.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
      expect(lineEl.textContent).toBe(line);
      expect(screen.queryByText(/not fully met$/, { selector: "h2" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("status")).toHaveLength(1);
      await expectNoSeriousViolations(container);
    });

    it("toggles the list from the first link, closed to start, with aria wiring", async () => {
      const user = userEvent.setup();
      serveRun(RUN_ID, runView("completed", { requirements: mixed }));
      const { container } = renderApp(PATH);
      const toggle = await screen.findByRole("button", { name: "See all Requirements" });
      const buttons = screen.getAllByRole("button");
      expect(buttons.indexOf(toggle)).toBeLessThan(buttons.indexOf(screen.getByRole("button", { name: "See what changed" })));
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByRole("heading", { name: "Requirements" })).not.toBeInTheDocument();
      await user.click(toggle);
      expect(toggle).toHaveTextContent("Hide Requirements");
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      const heading = screen.getByRole("heading", { name: "Requirements" });
      expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toContainElement(heading);
      const groups = within(document.getElementById("all-requirements")!).getAllByRole("region");
      expect(groups.map((g) => g.getAttribute("aria-label"))).toEqual(["Must-have", "Nice-to-have"]);
      const rows = within(groups[0]!).getAllByRole("listitem");
      expect(rows.map((r) => r.querySelector("p")!.textContent)).toEqual(["Requirement c", "Requirement d", "Requirement b", "Requirement a"]);
      expect(within(rows[0]!).getByText("Confirmed Gap")).toBeInTheDocument();
      expect(within(rows[0]!).getByRole("button", { name: "Why this verdict" })).toHaveAttribute("aria-expanded", "false");
      await user.click(within(rows[0]!).getByRole("button", { name: "Why this verdict" }));
      expect(within(rows[0]!).getByText("Reason c.")).toBeInTheDocument();
      await expectNoSeriousViolations(container);
      await user.click(toggle);
      expect(screen.queryByRole("heading", { name: "Requirements" })).not.toBeInTheDocument();
    });

    it("shows Evidence texts from the CV and the user's Answer, skips unknown IDs, and hides an empty 'Why'", async () => {
      const user = userEvent.setup();
      const rich = req("r", "met", { after: { verdict: "met", evidenceIds: ["b1", "ue1", "nope"], reason: "Because." } });
      const bare = req("s", "unmet", { after: { verdict: "unmet", evidenceIds: ["nope"], reason: "" } });
      serveRun(RUN_ID, runView("completed", { requirements: [rich, bare], userEvidence: [{ id: "ue1", questionId: "q1", requirementId: "r", text: "I led the Go migration." }] }));
      renderApp(PATH);
      await user.click(await screen.findByRole("button", { name: "See all Requirements" }));
      const rows = screen.getAllByRole("listitem").filter((li) => li.querySelector("p")?.textContent?.startsWith("Requirement"));
      const richRow = rows.find((r) => r.textContent?.includes("Requirement r"))!;
      const bareRow = rows.find((r) => r.textContent?.includes("Requirement s"))!;
      expect(within(bareRow).queryByRole("button", { name: "Why this verdict" })).not.toBeInTheDocument();
      await user.click(within(richRow).getByRole("button", { name: "Why this verdict" }));
      expect(within(richRow).getByText(/Built an internal tool\./)).toBeInTheDocument();
      expect(within(richRow).getByText(/I led the Go migration\./)).toBeInTheDocument();
      expect(within(richRow).getAllByText(/“/)).toHaveLength(2);
    });

    it("'and N more' opens the list and focuses its heading; when open it only moves focus", async () => {
      const user = userEvent.setup();
      serveRun(RUN_ID, runView("completed", { requirements: many(7) }));
      renderApp(PATH);
      await user.click(await screen.findByRole("button", { name: "and 2 more" }));
      const heading = screen.getByRole("heading", { name: "Requirements" });
      expect(heading).toHaveFocus();
      screen.getByRole("button", { name: "Hide Requirements" }).focus();
      await user.click(screen.getByRole("button", { name: "and 2 more" }));
      expect(screen.getByRole("heading", { name: "Requirements" })).toHaveFocus();
      expect(screen.getByRole("button", { name: "Hide Requirements" })).toBeInTheDocument();
    });

    it("opens Requirements and the CV independently, Requirements above the CV", async () => {
      const user = userEvent.setup();
      serveRun(RUN_ID, runView("completed", { requirements: mixed }));
      renderApp(PATH);
      await user.click(await screen.findByRole("button", { name: "See what changed" }));
      await user.click(screen.getByRole("button", { name: "See all Requirements" }));
      const list = document.getElementById("all-requirements")!;
      const cv = document.getElementById("what-changed")!;
      expect(list.compareDocumentPosition(cv) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      await user.click(screen.getByRole("button", { name: "Hide Requirements" }));
      expect(document.getElementById("what-changed")).toBeInTheDocument();
      expect(document.getElementById("all-requirements")).toBeNull();
    });
  });
});
