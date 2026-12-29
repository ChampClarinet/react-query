import { QueryClient } from "@tanstack/query-core";
import { useQuery as useTanstackQuery, useQueryClient } from "@tanstack/react-query";
import { useQuery } from "../src/index";

// Isolate the hook's query configuration while using the real TanStack
// QueryClient to execute it. No DOM or timing-dependent render is needed.
jest.mock("react", () => ({
  ...jest.requireActual("react"),
  useCallback: (fn: unknown) => fn,
  useEffect: jest.fn(),
  useMemo: (fn: () => unknown) => fn(),
  useState: (initial: unknown) => [initial, jest.fn()],
}));
jest.mock("@tanstack/react-query", () => ({
  useMutation: jest.fn(),
  useQuery: jest.fn(),
  useQueryClient: jest.fn(),
}));

describe("useQuery fetch error propagation", () => {
  let client: QueryClient;
  const queryKey = ["test"];

  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, cacheTime: Infinity } },
      logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
    });
    jest.mocked(useQueryClient).mockReturnValue(client);
    jest.mocked(useTanstackQuery).mockImplementation((options: any) => ({
      ...options,
      refetch: jest.fn(),
    }));
  });

  afterEach(() => {
    client.clear();
    jest.clearAllMocks();
  });

  function executeQuery() {
    const options = jest.mocked(useTanstackQuery).mock.calls[0][0];
    return client.fetchQuery(options as any);
  }

  it("preserves the original rejection with an error callback", async () => {
    const failure = new Error("fetch failed");
    const onError = jest.fn();
    useQuery({ queryKey, fetchFn: async () => { throw failure; }, onError });
    await expect(executeQuery()).rejects.toBe(failure);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
    expect(client.getQueryState(queryKey)?.error).toBe(failure);
  });

  it("preserves the original rejection without an error callback", async () => {
    const failure = new Error("fetch failed");
    useQuery({ queryKey, fetchFn: async () => { throw failure; } });
    await expect(executeQuery()).rejects.toBe(failure);
    expect(client.getQueryState(queryKey)?.error).toBe(failure);
  });

  it("still returns and caches successful data", async () => {
    const data = { id: 1 };
    const onFetched = jest.fn();
    const onError = jest.fn();
    useQuery({ queryKey, fetchFn: async () => data, onFetched, onError });
    await expect(executeQuery()).resolves.toEqual(data);
    expect(onFetched).toHaveBeenCalledWith(data);
    expect(onError).not.toHaveBeenCalled();
    expect(client.getQueryData(queryKey)).toEqual(data);
  });
});
