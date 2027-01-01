import { QueryClient } from "@tanstack/query-core";
import { useQuery as useTanstackQuery, useQueryClient } from "@tanstack/react-query";
import { useFetchList } from "../src/index";

// Capture the wrapper's query configuration; execute the actual query function
// through TanStack's QueryClient, without DOM or timing-dependent rendering.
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

describe("useFetchList onFetched", () => {
  let client: QueryClient;
  const queryKey = ["list"];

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
    return client.fetchQuery(jest.mocked(useTanstackQuery).mock.calls[0][0] as any);
  }

  it("calls the supplied callback with the fetched list exactly once", async () => {
    const rows = [{ id: 1 }, { id: 2 }];
    const onFetched = jest.fn();
    useFetchList({ queryKey, fetchFn: async () => rows, onFetched });
    await expect(executeQuery()).resolves.toEqual(rows);
    expect(onFetched).toHaveBeenCalledTimes(1);
    expect(onFetched).toHaveBeenCalledWith(rows);
    expect(client.getQueryData(queryKey)).toEqual(rows);
  });

  it("also invokes the callback for an empty successful list", async () => {
    const onFetched = jest.fn();
    useFetchList({ queryKey, fetchFn: async () => [], onFetched });
    await expect(executeQuery()).resolves.toEqual([]);
    expect(onFetched).toHaveBeenCalledTimes(1);
    expect(onFetched).toHaveBeenCalledWith([]);
  });

  it("preserves successful data when no callback is supplied", async () => {
    const rows = [{ id: 3 }];
    useFetchList({ queryKey, fetchFn: async () => rows });
    await expect(executeQuery()).resolves.toEqual(rows);
    expect(client.getQueryData(queryKey)).toEqual(rows);
  });
});
