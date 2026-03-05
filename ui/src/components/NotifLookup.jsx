import { useState, useCallback, useEffect } from 'react'
import Header from './Header/Header'
import SearchForm from './SearchForm'
import MessagesTable from './MessagesTable'
import TimelinePanel from './TimelinePanel'
import supportApiService from '../services/supportApiService'
import { AlertCircle } from 'lucide-react'

export default function NotifLookup() {
  const [searchLoading, setSearchLoading]   = useState(false)
  const [searchError, setSearchError]       = useState(null)
  const [messages, setMessages]             = useState(null)
  const [pagination, setPagination]         = useState(null)
  const [lastParams, setLastParams]         = useState(null)

  const [classifierVersion, setClassifierVersion] = useState('v2')

  const [selectedMessage, setSelectedMessage] = useState(null)
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [timelineError, setTimelineError]     = useState(null)
  const [timelineData, setTimelineData]       = useState(null)

  const handleSearch = useCallback(async (params) => {
    setSearchLoading(true)
    setSearchError(null)
    setMessages(null)
    setPagination(null)
    setSelectedMessage(null)
    setTimelineData(null)
    setLastParams(params)

    try {
      const result = await supportApiService.searchMessages(params)
      setMessages(result.messages || [])
      setPagination(result.pagination || null)
    } catch (err) {
      setSearchError(err.message)
    } finally {
      setSearchLoading(false)
    }
  }, [])

  const handlePageChange = useCallback(async (newPage) => {
    if (!lastParams) return
    const params = { ...lastParams, page: newPage }
    setSearchLoading(true)
    setSearchError(null)

    try {
      const result = await supportApiService.searchMessages(params)
      setMessages(result.messages || [])
      setPagination(result.pagination || null)
      setSelectedMessage(null)
      setTimelineData(null)
    } catch (err) {
      setSearchError(err.message)
    } finally {
      setSearchLoading(false)
    }
  }, [lastParams])

  const fetchTimeline = useCallback(async (msg, version) => {
    if (!msg) return
    setTimelineData(null)
    setTimelineError(null)
    setTimelineLoading(true)

    try {
      const result = await supportApiService.getTimeline({
        messageId: msg.id,
        year:  lastParams?.year,
        month: lastParams?.month,
        classifierVersion: version,
      })
      setTimelineData(result)
    } catch (err) {
      setTimelineError(err.message)
    } finally {
      setTimelineLoading(false)
    }
  }, [lastParams])

  const handleSelectMessage = useCallback(async (msg) => {
    setSelectedMessage(msg)
    fetchTimeline(msg, classifierVersion)
  }, [fetchTimeline, classifierVersion])

  useEffect(() => {
    if (selectedMessage) fetchTimeline(selectedMessage, classifierVersion)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classifierVersion])

  const handleCloseTimeline = useCallback(() => {
    setSelectedMessage(null)
    setTimelineData(null)
    setTimelineError(null)
  }, [])

  const showTimeline = selectedMessage || timelineLoading || timelineError

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header />

      <main className="flex-1 max-w-screen-xl mx-auto w-full px-4 py-6">
        <div className={`grid gap-5 ${showTimeline ? 'grid-cols-[320px_1fr_380px]' : 'grid-cols-[320px_1fr]'}`}>
          {/* Left: Search form */}
          <div className="sticky top-6 h-fit">
            <SearchForm
              onSearch={handleSearch}
              loading={searchLoading}
              classifierVersion={classifierVersion}
              onVersionChange={setClassifierVersion}
            />
          </div>

          {/* Center: Results */}
          <div className="space-y-4">
            {searchError && (
              <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm">
                <AlertCircle size={16} className="flex-shrink-0" />
                {searchError}
              </div>
            )}

            {searchLoading && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 flex flex-col items-center text-gray-400">
                <span className="animate-spin h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full mb-4" />
                <p className="text-sm">Searching messages…</p>
              </div>
            )}

            {!searchLoading && messages !== null && (
              <MessagesTable
                messages={messages}
                pagination={pagination}
                selectedId={selectedMessage?.id}
                onSelect={handleSelectMessage}
                onPageChange={handlePageChange}
              />
            )}

            {!searchLoading && messages === null && !searchError && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 flex flex-col items-center text-gray-300">
                <svg className="w-12 h-12 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 111 11a6 6 0 0116 0z" />
                </svg>
                <p className="text-sm font-medium text-gray-400">Use the search form to find messages</p>
              </div>
            )}
          </div>

          {/* Right: Timeline */}
          {showTimeline && (
            <div className="sticky top-6 h-fit">
              <TimelinePanel
                data={timelineData}
                loading={timelineLoading}
                error={timelineError}
                onClose={handleCloseTimeline}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
