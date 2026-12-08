import service from "@/lib/request";

export interface JobItem {
  id: number;
  source: string;
  title: string;
  company: string;
  city?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  experience?: string | null;
  education?: string | null;
  description?: string | null;
  parsedJson?: string | null;
  skills?: string | null;
  batch?: string | null;
  industry?: string | null;
  nature?: string | null;
  appLink?: string | null;
  sourceLink?: string | null;
  deadline?: string | null;
  publishTime?: string | null;
  crawlTime?: string | null;
  status?: string | null;
}

export interface JobPageParams {
  pageNum: number;
  pageSize: number;
  keyword?: string;
  city?: string;
  industry?: string;
  batch?: string;
  todayOnly?: boolean;
}

export interface JobPageResult {
  records: JobItem[];
  total: number;
  size: number;
  current: number;
  pages: number;
}

export interface JobCrawlStatus {
  state: "IDLE" | "RUNNING" | "SUCCESS" | "FAILED";
  version?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  fetched: number;
  persisted: number;
  failedFiles: number;
  message?: string | null;
}

const PROFILE_TIMEOUT_MS = 120000;

export const jobService = {
  pageJobs: async (params: JobPageParams) => {
    return service.get<JobPageResult>("/xunzhi/v1/jobs", { params });
  },
  getJob: async (id: number) => {
    return service.get<JobItem>(`/xunzhi/v1/jobs/${id}`);
  },
  triggerCrawl: async () => {
    return service.post<JobCrawlStatus, Record<string, never>>(
      "/xunzhi/v1/jobs/crawl",
      {},
    );
  },
  crawlStatus: async () => {
    return service.get<JobCrawlStatus>("/xunzhi/v1/jobs/crawl/status");
  },
  generateProfile: async (id: number) => {
    return service.post<JobItem, Record<string, never>>(
      `/xunzhi/v1/jobs/${id}/profile`,
      {},
      { timeout: PROFILE_TIMEOUT_MS },
    );
  },
};
