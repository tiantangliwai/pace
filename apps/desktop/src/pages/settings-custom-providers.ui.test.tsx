import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomProvidersSection } from "./settings-custom-providers";

const emptyReport = { configPath: "/agent/models.json", providers: [], errors: [] };

let invoke: ReturnType<typeof vi.fn>;

beforeEach(() => {
  invoke = vi.fn(async (command: string) => {
    if (command === "list_custom_providers") return emptyReport;
    if (command === "upsert_custom_provider") return emptyReport;
    if (command === "fetch_custom_provider_models") {
      return {
        models: [
          { id: "gpt-4o" },
          { id: "m-two", name: "Model Two" },
        ],
        errors: [],
      };
    }
    throw new Error(`unexpected backend command ${command}`);
  });
  window.pace = {
    invoke,
    onBackendEvent: vi.fn(() => vi.fn()),
    onBrowserEvent: vi.fn(() => vi.fn()),
    onUpdateEvent: vi.fn(() => vi.fn()),
    onWindowFocusChanged: vi.fn(() => vi.fn()),
    onNavigateRequest: vi.fn(() => vi.fn()),
  } as never;
});

afterEach(() => {
  delete window.pace;
});

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CustomProvidersSection />
    </QueryClientProvider>,
  );
}

describe("custom provider form — image input multi-select", () => {
  it("offers a checkbox per model and saves the selection as supportsImages", async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await screen.findByRole("button", { name: "Add provider" }));
    await user.type(screen.getByRole("textbox", { name: "Provider ID" }), "my-proxy");
    await user.type(screen.getByRole("textbox", { name: "Display name" }), "My Proxy");
    await user.type(
      screen.getByRole("textbox", { name: "Base URL" }),
      "https://api.example.com/v1",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Models" }),
      "gpt-4o | GPT-4o | 128000\nplain | Plain",
    );

    const picker = await screen.findByTestId("custom-provider-image-input");
    expect(within(picker).getAllByRole("checkbox")).toHaveLength(2);
    expect(within(picker).getByRole("checkbox", { name: "gpt-4o" })).not.toBeChecked();

    await user.click(within(picker).getByRole("checkbox", { name: "gpt-4o" }));
    expect(within(picker).getByRole("checkbox", { name: "gpt-4o" })).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Add provider" }));

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith(
        "upsert_custom_provider",
        expect.objectContaining({
          input: expect.objectContaining({
            models: [
              {
                id: "gpt-4o",
                name: "GPT-4o",
                contextWindow: 128000,
                supportsImages: true,
              },
              { id: "plain", name: "Plain" },
            ],
          }),
        }),
      );
    });
  });

  it("fetches the provider's model list and merges the new ids", async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await screen.findByRole("button", { name: "Add provider" }));
    await user.type(screen.getByRole("textbox", { name: "Provider ID" }), "my-proxy");
    await user.type(screen.getByRole("textbox", { name: "Display name" }), "My Proxy");
    await user.type(
      screen.getByRole("textbox", { name: "Base URL" }),
      "https://api.example.com/v1",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Models" }),
      "gpt-4o | GPT-4o | 128000",
    );

    await user.click(
      await screen.findByRole("button", { name: "Fetch models" }),
    );

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith("fetch_custom_provider_models", {
        input: {
          baseUrl: "https://api.example.com/v1",
          apiFormat: "openai-completions",
          apiKey: "",
        },
      });
    });
    const models = screen.getByRole("textbox", { name: "Models" });
    expect(models).toHaveValue("gpt-4o | GPT-4o | 128000\nm-two|Model Two");
    expect(
      await screen.findByText("Fetched 2 model(s), added 1."),
    ).toBeInTheDocument();
  });

  it("shows the provider's error when the fetch fails", async () => {
    invoke = vi.fn(async (command: string) => {
      if (command === "list_custom_providers") return emptyReport;
      if (command === "fetch_custom_provider_models") {
        return { models: [], errors: ["GET https://api.example.com/v1/models responded 401."] };
      }
      throw new Error(`unexpected backend command ${command}`);
    });
    window.pace = { ...window.pace, invoke } as never;
    const user = userEvent.setup();
    renderSection();

    await user.click(await screen.findByRole("button", { name: "Add provider" }));
    await user.type(
      screen.getByRole("textbox", { name: "Base URL" }),
      "https://api.example.com/v1",
    );
    await user.click(
      await screen.findByRole("button", { name: "Fetch models" }),
    );

    expect(
      await screen.findByText(/responded 401/),
    ).toBeInTheDocument();
  });
});
