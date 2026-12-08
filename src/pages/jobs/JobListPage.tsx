import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  CalendarClock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  jobService,
  type JobCrawlStatus,
  type JobItem,
  type JobPageResult,
} from "@/services/jobService";

const INDUSTRIES = [
  "互联网/科技",
  "通信/电子",
  "金融",
  "制造业",
  "医药/生物",
  "能源/电力",
  "交通/物流",
  "教育",
  "咨询/专业服务",
  "快消/零售",
  "传媒/文化",
  "建筑/房地产",
  "政府/公共事业",
  "其他",
];

const PAGE_SIZE = 10;

type Filters = {
  keyword: string;
  city: string;
  industry: string;
  todayOnly: boolean;
};

const EMPTY_FILTERS: Filters = {
  keyword: "",
  city: "",
  industry: "",
  todayOnly: false,
};

const toMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const formatDate = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("zh-CN");
};

const toStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

export default function JobListPage() {
  const [keywordInput, setKeywordInput] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [industryInput, setIndustryInput] = useState("");
  const [todayOnlyInput, setTodayOnlyInput] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<JobPageResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crawl, setCrawl] = useState<JobCrawlStatus | null>(null);
  const [crawlLoading, setCrawlLoading] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await jobService.pageJobs({
        pageNum: page,
        pageSize: PAGE_SIZE,
        keyword: filters.keyword || undefined,
        city: filters.city || undefined,
        industry: filters.industry || undefined,
        todayOnly: filters.todayOnly || undefined,
      });
      setData(result);
    } catch (loadError) {
      setError(toMessage(loadError, "岗位列表加载失败"));
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    jobService
      .crawlStatus()
      .then(setCrawl)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (crawl?.state !== "RUNNING") {
      return;
    }
    const timer = window.setInterval(() => {
      jobService
        .crawlStatus()
        .then((status) => {
          setCrawl(status);
          if (status.state !== "RUNNING") {
            void loadJobs();
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [crawl?.state, loadJobs]);

  const handleSearch = () => {
    setPage(1);
    setFilters({
      keyword: keywordInput.trim(),
      city: cityInput.trim(),
      industry: industryInput,
      todayOnly: todayOnlyInput,
    });
  };

  const handleReset = () => {
    setKeywordInput("");
    setCityInput("");
    setIndustryInput("");
    setTodayOnlyInput(false);
    setPage(1);
    setFilters(EMPTY_FILTERS);
  };

  const handleCrawl = async () => {
    setCrawlLoading(true);
    setError(null);
    try {
      const status = await jobService.triggerCrawl();
      setCrawl(status);
    } catch (crawlError) {
      setError(toMessage(crawlError, "触发采集失败"));
    } finally {
      setCrawlLoading(false);
    }
  };

  const handleOpenDetail = async (job: JobItem) => {
    setSelectedJob(job);
    setDetailError(null);
    try {
      const detail = await jobService.getJob(job.id);
      setSelectedJob(detail);
    } catch (detailLoadError) {
      setDetailError(toMessage(detailLoadError, "岗位详情加载失败"));
    }
  };

  const handleGenerateProfile = async () => {
    if (!selectedJob) {
      return;
    }
    setProfileLoading(true);
    setDetailError(null);
    try {
      const updated = await jobService.generateProfile(selectedJob.id);
      setSelectedJob(updated);
      setData((previous) =>
        previous
          ? {
              ...previous,
              records: previous.records.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : previous,
      );
    } catch (profileError) {
      setDetailError(toMessage(profileError, "岗位画像生成失败"));
    } finally {
      setProfileLoading(false);
    }
  };

  const parsedProfile = useMemo(() => {
    if (!selectedJob?.parsedJson) {
      return null;
    }
    try {
      return JSON.parse(selectedJob.parsedJson) as Record<string, unknown>;
    } catch {
      return null;
    }
  }, [selectedJob?.parsedJson]);

  const skillTags = useMemo(() => {
    if (!selectedJob?.skills) {
      return [];
    }
    return selectedJob.skills
      .split(/[,，、]/)
      .map((skill) => skill.trim())
      .filter(Boolean);
  }, [selectedJob?.skills]);

  const records = data?.records ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.pages ?? 0;
  const crawlRunning = crawl?.state === "RUNNING";

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <Briefcase className="h-6 w-6 text-indigo-500" />
              <h1 className="text-2xl font-semibold">岗位速览</h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              每日更新校招岗位情报，支持关键词、城市与行业筛选
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="outline"
              onClick={() => void handleCrawl()}
              disabled={crawlLoading || crawlRunning}
            >
              <RefreshCw
                className={`h-4 w-4 ${crawlRunning ? "animate-spin" : ""}`}
              />
              {crawlRunning ? "采集中" : "更新岗位数据"}
            </Button>
            <span className="text-xs text-slate-400">
              {crawl?.message || "尚未执行采集"}
            </span>
          </div>
        </header>

        <Card className="border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="搜索岗位、公司或地点"
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleSearch();
                  }
                }}
              />
            </div>
            <Input
              className="w-40"
              placeholder="城市，如 北京"
              value={cityInput}
              onChange={(event) => setCityInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  handleSearch();
                }
              }}
            />
            <select
              className="h-10 w-44 rounded-md border border-input bg-background px-3 text-sm"
              value={industryInput}
              onChange={(event) => setIndustryInput(event.target.value)}
            >
              <option value="">全部行业</option>
              {INDUSTRIES.map((industry) => (
                <option key={industry} value={industry}>
                  {industry}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300"
                checked={todayOnlyInput}
                onChange={(event) => setTodayOnlyInput(event.target.checked)}
              />
              今日新增
            </label>
            <Button onClick={handleSearch}>搜索</Button>
            <Button variant="ghost" onClick={handleReset}>
              重置
            </Button>
          </div>
        </Card>

        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>
            共 {total} 个岗位
            {data
              ? ` · 第 ${data.current} / ${Math.max(totalPages, 1)} 页`
              : ""}
          </span>
          {loading && <span className="text-indigo-500">加载中…</span>}
        </div>

        {error && (
          <Card className="border-red-100 bg-red-50 p-4 text-sm text-red-600">
            {error}
          </Card>
        )}

        {!loading && records.length === 0 && !error && (
          <Card className="p-10 text-center text-sm text-slate-500">
            暂无岗位数据，点击右上角「更新岗位数据」拉取最新校招信息
          </Card>
        )}

        <div className="space-y-3">
          {records.map((job) => (
            <Card
              key={job.id}
              className="cursor-pointer border-slate-200 p-5 transition hover:border-indigo-200 hover:shadow-md"
              onClick={() => void handleOpenDetail(job)}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="line-clamp-2 text-base font-semibold text-slate-900">
                      {job.title}
                    </h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        job.status === "CLOSED"
                          ? "bg-slate-100 text-slate-500"
                          : "bg-emerald-50 text-emerald-600"
                      }`}
                    >
                      {job.status === "CLOSED" ? "已截止" : "招聘中"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{job.company}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    {job.city && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {job.city}
                      </span>
                    )}
                    {job.batch && <span>批次：{job.batch}</span>}
                    {job.industry && <span>行业：{job.industry}</span>}
                    {job.deadline && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        截止 {job.deadline}
                      </span>
                    )}
                    {job.publishTime && (
                      <span>发布 {formatDate(job.publishTime)}</span>
                    )}
                  </div>
                </div>
                {job.appLink && (
                  <a
                    href={job.appLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    投递
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>

        <div className="flex items-center justify-end gap-3">
          <Button
            variant="outline"
            disabled={page <= 1 || loading}
            onClick={() => setPage((previous) => Math.max(previous - 1, 1))}
          >
            上一页
          </Button>
          <span className="text-sm text-slate-500">
            {page} / {Math.max(totalPages, 1)}
          </span>
          <Button
            variant="outline"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((previous) => previous + 1)}
          >
            下一页
          </Button>
        </div>
      </div>

      <Dialog
        open={Boolean(selectedJob)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedJob(null);
            setDetailError(null);
          }
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedJob?.title}</DialogTitle>
            <DialogDescription>
              {selectedJob?.company}
              {selectedJob?.city ? ` · ${selectedJob.city}` : ""}
            </DialogDescription>
          </DialogHeader>

          {detailError && (
            <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
              {detailError}
            </div>
          )}

          <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
            <span>批次：{selectedJob?.batch || "-"}</span>
            <span>行业：{selectedJob?.industry || "-"}</span>
            <span>企业性质：{selectedJob?.nature || "-"}</span>
            <span>投递截止：{selectedJob?.deadline || "-"}</span>
            <span>发布时间：{formatDate(selectedJob?.publishTime) || "-"}</span>
            <span>数据来源：{selectedJob?.source || "-"}</span>
          </div>

          <div className="whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-sm text-slate-600">
            {selectedJob?.description || "暂无岗位描述"}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => void handleGenerateProfile()}
              disabled={profileLoading}
            >
              <Sparkles className="h-4 w-4" />
              {profileLoading
                ? "生成中…"
                : parsedProfile
                  ? "重新生成画像"
                  : "生成岗位画像"}
            </Button>
            {selectedJob?.appLink && (
              <Button size="sm" variant="outline" asChild>
                <a href={selectedJob.appLink} target="_blank" rel="noreferrer">
                  前往投递
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Button>
            )}
          </div>

          {parsedProfile && (
            <div className="space-y-3 rounded-md border border-indigo-100 bg-indigo-50/40 p-4 text-sm">
              {typeof parsedProfile.summary === "string" && (
                <p className="font-medium text-slate-800">
                  {parsedProfile.summary}
                </p>
              )}
              {[
                ["岗位职责", toStringList(parsedProfile.responsibilities)],
                ["任职要求", toStringList(parsedProfile.requirements)],
                ["面试考察点", toStringList(parsedProfile.interviewFocus)],
                ["关键词", toStringList(parsedProfile.keywords)],
              ].map(([label, values]) =>
                (values as string[]).length > 0 ? (
                  <div key={label as string}>
                    <p className="mb-1 text-xs font-semibold text-indigo-700">
                      {label as string}
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-slate-600">
                      {(values as string[]).map((value) => (
                        <li key={value}>{value}</li>
                      ))}
                    </ul>
                  </div>
                ) : null,
              )}
            </div>
          )}

          {skillTags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {skillTags.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
