// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const setLike = vi.fn();
vi.mock("@/features/social/actions", () => ({ setLike: (...args: unknown[]) => setLike(...args) }));

const { LikeButton } = await import("./like-button");

afterEach(cleanup);

describe("LikeButton", () => {
  it("fills and counts instantly, then keeps the change once saved", async () => {
    setLike.mockResolvedValue({ ok: true });
    render(<LikeButton workoutId="w1" liked={false} count={2} />);

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Like" })));

    const button = screen.getByRole("button", { name: "Unlike" });
    expect(button).toHaveProperty("ariaPressed", "true");
    expect(button.textContent).toBe("3");
    expect(setLike).toHaveBeenCalledWith("w1", true);
  });

  it("rolls back when the save fails", async () => {
    setLike.mockResolvedValue({ ok: false, message: "Couldn't do that." });
    render(<LikeButton workoutId="w1" liked count={1} />);

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Unlike" })));

    const button = screen.getByRole("button", { name: "Unlike" });
    expect(button.textContent).toBe("1");
    expect(setLike).toHaveBeenCalledWith("w1", false);
  });

  it("hides a zero count", () => {
    render(<LikeButton workoutId="w1" liked={false} count={0} />);
    expect(screen.getByRole("button", { name: "Like" }).textContent).toBe("");
  });
});
