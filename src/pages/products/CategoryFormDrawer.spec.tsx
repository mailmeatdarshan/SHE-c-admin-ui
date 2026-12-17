import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CategoryFormDrawer from "./CategoryFormDrawer";
import * as api from "@/http/api";

const renderDrawer = (onClose = vi.fn()) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <CategoryFormDrawer isOpen onClose={onClose} />
    </QueryClientProvider>
  );
};

describe("CategoryFormDrawer", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("submits category payload matching catalog-service validator", async () => {
    const createSpy = vi
      .spyOn(api, "createCategory")
      .mockResolvedValue({ data: { id: "65f000000000000000000001" } } as never);

    renderDrawer();

    fireEvent.change(screen.getByLabelText(/Category Name/i), {
      target: { value: "Industrial Paints" },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: "High-durability industrial coatings" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Add Attribute/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Finish/i), {
      target: { value: "Finish" },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Matte, Satin, Gloss/i), {
      target: { value: "Matte, Gloss" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create Category/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: "Industrial Paints",
        description: "High-durability industrial coatings",
        priceConfiguration: {
          Size: {
            priceType: "base",
            availableOptions: ["1L", "4L", "10L", "20L"],
          },
        },
        attributes: [
          {
            name: "Finish",
            widgetType: "dropdown",
            defaultValue: "Matte",
            availableOptions: ["Matte", "Gloss"],
          },
        ],
      });
    });

    expect(
      await screen.findByText(/Category created successfully!/i)
    ).toBeInTheDocument();
  });

  it("surfaces backend error message when category creation fails", async () => {
    vi.spyOn(api, "createCategory").mockRejectedValue({
      message: "Request failed with status code 400",
      response: {
        status: 400,
        data: {
          errors: [{ msg: "Category with this name already exists" }],
        },
      },
    });

    renderDrawer();

    fireEvent.change(screen.getByLabelText(/Category Name/i), {
      target: { value: "Industrial Paints" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create Category/i }));

    expect(
      await screen.findByText("Category with this name already exists")
    ).toBeInTheDocument();
  });
});
