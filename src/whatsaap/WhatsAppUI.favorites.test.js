import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WhatsAppUI from "./WhatsAppUI";

jest.mock("socket.io-client", () => ({ io: () => ({ on: jest.fn(), off: jest.fn(), emit: jest.fn(), disconnect: jest.fn() }) }));
jest.mock("../pages/retention/WhatsAppCartDrawer", () => () => null);
const phone = "9876543210";
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const response = data => ({ ok: true, text: async () => JSON.stringify(data) });
const chats = (count, name = "Bina") => ({ items: [{ phone, displayName: name, unreadCount: 0 }], counts: { all: 1, unread: 0, favourite: count }, hasMore: false });
const open = () => render(<MemoryRouter><WhatsAppUI /></MemoryRouter>);
const conversationCalls = () => fetch.mock.calls.filter(([url]) => url.includes("/conversations?"));

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  sessionStorage.setItem("user", JSON.stringify({ _id: "agent", role: "Sales Agent", fullName: "Agent" }));
  localStorage.setItem("wa:favorites:agent", JSON.stringify({ [phone]: true }));
  jest.spyOn(window.HTMLMediaElement.prototype, "play").mockResolvedValue();
  jest.spyOn(window.HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  global.fetch = jest.fn();
});
afterEach(() => jest.restoreAllMocks());

test("migration refreshes the scoped count and Favourites list without reloading", async () => {
  const migration = deferred();
  let saved = false;
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: false, favoritePhones: [] });
    if (url.endsWith("/favorites/migrate")) { await migration.promise; saved = true; return response({ favoritePhones: [phone] }); }
    if (url.includes("/conversations?")) return response(chats(saved ? 1 : 0));
    return response([]);
  });
  open();
  await screen.findByText("Bina");
  expect(screen.getByRole("button", { name: "Favourites (0)" })).toBeTruthy();
  await act(async () => migration.resolve());
  await screen.findByRole("button", { name: "Favourites (1)" });
  expect(conversationCalls()).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Favourites (1)" }));
  await waitFor(() => expect(conversationCalls().at(-1)[0]).toContain("tab=favourite"));
  expect(await screen.findByText("Bina")).toBeTruthy();
});

test("a delayed pre-migration response cannot restore zero or stale rows", async () => {
  const initial = deferred(); let calls = 0;
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: false, favoritePhones: [] });
    if (url.endsWith("/favorites/migrate")) return response({ favoritePhones: [phone] });
    if (url.includes("/conversations?")) { calls++; return calls === 1 ? initial.promise : response(chats(1)); }
    return response([]);
  });
  open();
  await screen.findByRole("button", { name: "Favourites (1)" });
  await act(async () => initial.resolve(response(chats(0, "Stale name"))));
  expect(screen.getByRole("button", { name: "Favourites (1)" })).toBeTruthy();
  expect(screen.queryByText("Stale name")).toBeNull();
  expect(screen.getByText("Bina")).toBeTruthy();
});

test("uses the server's accessible-chat count rather than the migrated phone count", async () => {
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: false, favoritePhones: [] });
    if (url.endsWith("/favorites/migrate")) return response({ favoritePhones: [phone] });
    if (url.includes("/conversations?")) return response({ items: [], counts: { all: 0, unread: 0, favourite: 0 } });
    return response([]);
  });
  open();
  await waitFor(() => expect(conversationCalls()).toHaveLength(2));
  expect(screen.getByRole("button", { name: "Favourites (0)" })).toBeTruthy();
});

test("already-initialized favourites do not trigger a migration or extra refresh", async () => {
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: true, favoritePhones: [phone] });
    if (url.includes("/conversations?")) return response(chats(1));
    return response([]);
  });
  open();
  await screen.findByRole("button", { name: "Favourites (1)" });
  expect(conversationCalls()).toHaveLength(1);
  expect(fetch.mock.calls.some(([url]) => url.endsWith("/favorites/migrate"))).toBe(false);
});

test("a failed migration keeps the cached favourite without inventing a saved count", async () => {
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: false, favoritePhones: [] });
    if (url.endsWith("/favorites/migrate")) return { ok: false, status: 503, text: async () => JSON.stringify({ message: "Unavailable" }) };
    if (url.includes("/conversations?")) return response(chats(0));
    return response([]);
  });
  open();
  await screen.findByText("Bina");
  expect(conversationCalls()).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Favourites (0)" })).toBeTruthy();
  expect(JSON.parse(localStorage.getItem("wa:favorites:agent"))).toEqual({ [phone]: true });
});

test("migration finishing after unmount does not start a conversation refresh", async () => {
  const migration = deferred();
  fetch.mockImplementation(async (url) => {
    if (url.endsWith("/favorites")) return response({ initialized: false, favoritePhones: [] });
    if (url.endsWith("/favorites/migrate")) return migration.promise;
    if (url.includes("/conversations?")) return response(chats(0));
    return response([]);
  });
  const view = open();
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.endsWith("/favorites/migrate"))).toBe(true));
  view.unmount();
  await act(async () => migration.resolve(response({ favoritePhones: [phone] })));
  expect(conversationCalls()).toHaveLength(1);
});
