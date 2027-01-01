import { createRoot } from 'react-dom/client'
import { useState, useEffect, useRef, lazy, Suspense, Fragment, type ReactNode } from 'react'
import {
  BookOpen,
  LibraryBig,
  FlaskConical,
  BookMarked,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ChevronDown,
  ChevronRight,
  Check,
  Clock3,
  NotebookPen,
  Bookmark,
  X,
  ArrowRight,
  ArrowLeft,
  Menu,
  CircleCheck,
  ExternalLink,
  Copy,
  Lightbulb,
  ListChecks,
  RotateCcw,
  FileText,
  Sigma,
  GraduationCap,
} from 'lucide-react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { chapters, lessons, chapterOf, type Section } from './course'
import { practice } from './practice'
import { Flow } from './Flow'
import './style.css'
import { Research, Credits } from './Research'
const Lab = lazy(() => import('./Lab'))
const repo = 'https://github.com/TonyChouZJU/EmbodiedFlowMatching-Course'
type Panel = '搜索课程' | '学习笔记' | '交互实验室' | '公式手册' | '我的收藏' | '学习报告'

const pad = (n: number) => String(n).padStart(2, '0')
function useSaved<T>(key: string, initial: T) {
  const [val, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem('flow-' + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('flow-' + key, JSON.stringify(val))
    } catch {
      /* remain usable in private contexts */
    }
  }, [key, val])
  return [val, set] as const
}
function TeX({ eq, block = false }: { eq: string; block?: boolean }) {
  return (
    <span
      className={block ? 'mathblock' : ''}
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(eq, { displayMode: block, throwOnError: true, strict: 'error' }),
      }}
    />
  )
}
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i}>
          {line
            .split(/(\$[^$]+\$|\*\*.+?\*\*)/g)
            .map((part, k) =>
              part.startsWith('$') ? (
                <TeX key={k} eq={part.slice(1, -1)} />
              ) : part.startsWith('**') ? (
                <strong key={k}>{part.slice(2, -2)}</strong>
              ) : (
                part
              ),
            )}
        </p>
      ))}
    </>
  )
}
function Formula({ s }: { s: Section }) {
  return (
    <div className="formula">
      <TeX eq={s[2]!} block />
      <div>
        <Rich text={s[3]!} />
      </div>
    </div>
  )
}
function Code({ code, language = 'Python' }: { code: string; language?: string }) {
  const [state, set] = useState('复制')
  return (
    <div className="code">
      <div>
        {language}
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              set('已复制')
            } catch {
              set('请手动复制')
            }
            setTimeout(() => set('复制'), 2000)
          }}
        >
          <Copy size={14} />
          {state}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  )
}
function Quiz({ idx, answer, choose }: { idx: number; answer?: number; choose: (n: number) => void }) {
  const [q, options, right, hint] = lessons[idx].quiz
  return (
    <section className="quiz">
      <h2>
        <ListChecks />
        随堂测验
      </h2>
      <p>{q}</p>
      {options.map((op, i) => (
        <button
          key={op}
          className={'answer ' + (answer === i ? (i === right ? 'correct' : 'wrong') : '')}
          onClick={() => choose(i)}
        >
          <span>{'ABC'[i]}</span>
          {op}
          {answer === i && (i === right ? <CircleCheck /> : <X />)}
        </button>
      ))}
      {answer !== undefined && (
        <div className="feedback" role="status">
          <b>{answer === right ? '回答正确' : '再想一想'}</b>　{hint}
          <button className="textbtn" onClick={() => choose(-1)}>
            <RotateCcw size={14} />
            重做
          </button>
        </div>
      )}
    </section>
  )
}
function Modal({ name, close, children }: { name: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      aria-label={name}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <header>
          <h2>{name}</h2>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </header>
        <div className="body">{children}</div>
      </section>
    </dialog>
  )
}
function getIndex() {
  const i = lessons.findIndex((l) => location.hash === '#/' + l.id)
  return Math.max(0, i)
}
function toggle(arr: number[], x: number) {
  return arr.includes(x) ? arr.filter((i) => i !== x) : [...arr, x]
}
function Github() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
      <path d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.11.79-.25.79-.56V20.7c-3.23.7-3.91-1.37-3.91-1.37-.53-1.34-1.29-1.7-1.29-1.7-1.06-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.39.97.1-.75.41-1.27.74-1.56-2.58-.3-5.29-1.29-5.29-5.74 0-1.27.45-2.31 1.2-3.13-.12-.3-.52-1.48.12-3.08 0 0 .98-.31 3.19 1.19a11 11 0 0 1 5.81 0c2.21-1.5 3.18-1.19 3.18-1.19.65 1.6.24 2.78.12 3.08.75.82 1.2 1.86 1.2 3.13 0 4.46-2.72 5.44-5.3 5.73.42.36.79 1.07.79 2.15v3.07c0 .31.21.68.8.56A11.6 11.6 0 0 0 12 .7Z" />
    </svg>
  )
}
function App() {
  const [idx, setIdx] = useState(getIndex)
  const [research, setResearch] = useState(location.hash === '#/research')
  const [light, setLight] = useSaved('light', false)
  const [done, complete] = useSaved<number[]>('done', [])
  const [stars, star] = useSaved<number[]>('stars', [])
  const [notes, note] = useSaved<Record<number, string>>('notes', {})
  const [answers, answer] = useSaved<Record<number, number>>('answers', {})
  const [fold, setFold] = useState(false),
    [mobile, setMobile] = useState(false)
  const [open, openCh] = useState([0, 1, chapterOf(idx)].filter((i, j, a) => a.indexOf(i) === j))
  const [panel, setPanel] = useState<Panel | null>(null)
  const [query, search] = useState('')
  const [tab, switchTab] = useState(false)
  const current = lessons[idx],
    chapter = chapterOf(idx)
  const project = practice[current.id]
  const progress = Math.round((100 * done.length) / lessons.length)
  const selected = useRef<HTMLButtonElement>(null)
  function show(name: Panel | null) {
    setPanel(name)
    search('')
    switchTab(false)
    setMobile(false)
  }
  function openResearch() {
    if (location.hash !== '#/research') history.pushState(null, '', '#/research')
    setResearch(true)
    setFold(false)
    show(null)
    window.scrollTo(0, 0)
  }
  function go(i: number) {
    setResearch(false)
    const hash = '#/' + lessons[i].id
    if (location.hash !== hash) history.pushState(null, '', hash)
    setIdx(i)
    show(null)
    window.scrollTo(0, 0)
    openCh((prev) => (prev.includes(chapterOf(i)) ? prev : prev.concat(chapterOf(i))))
  }
  useEffect(() => {
    const pop = () => (location.hash === '#/research' ? openResearch() : go(getIndex()))
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('.full')) {
        e.preventDefault()
        show('搜索课程')
      }
      if (e.key === 'Escape') setMobile(false)
    }
    window.addEventListener('hashchange', pop)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', pop)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    document.title = (research ? '研究导读' : current.title) + ' · FlowLab 具身智能交互课程'
    const row = selected.current,
      contents = row?.closest('.contents')
    if (row && contents) {
      const a = row.getBoundingClientRect(),
        b = contents.getBoundingClientRect()
      if (a.bottom > b.bottom || a.top < b.top) contents.scrollTop += a.top - b.top - b.height / 2
    }
  }, [idx, mobile, fold, research])
  const results = lessons
    .map((l, i) => ({ l, i }))
    .filter(({ l, i }) => {
      if (panel === '学习笔记') return notes[i]?.trim()
      if (panel === '我的收藏') return stars.includes(i)
      if (panel === '学习报告') return !done.includes(i)
      if (panel === '公式手册' && !l.sections.some((s) => s[2])) return false
      return (chapters[chapterOf(i)] + ' ' + JSON.stringify(l) + ' ' + JSON.stringify(practice[l.id] ?? ''))
        .toLowerCase()
        .includes(query.toLowerCase().trim())
    })
  const list = (
    <div className="results">
      {!results.length && (
        <p>
          {panel === '我的收藏'
            ? '点击课程标题上方的书签，即可收藏该课。'
            : panel === '学习笔记'
              ? '还没有笔记，先记录一个想法吧。'
              : panel === '学习报告'
                ? '全部课程已学完，可以随时回到目录复习。'
                : '没有匹配的内容，试试「速度」或「高斯」。'}
        </p>
      )}
      {results.map(({ l, i }) => (
        <Fragment key={i}>
          <button className="result" onClick={() => go(i)}>
            <span className="number">{l.id}</span>
            <span>
              <b>{panel === '交互实验室' ? l.lab : l.title}</b>
              <small>{panel === '学习笔记' ? notes[i] : panel === '交互实验室' ? l.title : l.intro}</small>
            </span>
            <ChevronRight size={17} />
          </button>
          {panel === '公式手册' && l.sections.filter((s) => s[2]).map((s, k) => <Formula key={k} s={s} />)}
        </Fragment>
      ))}
    </div>
  )
  const notesButton = (
    <button onClick={() => show('学习笔记')}>
      <NotebookPen size={17} />
      {notes[idx]?.trim() ? '笔记已存' : '记笔记'}
    </button>
  )
  const isSaved = stars.includes(idx)
  const nav = (
    <>
      <button
        className={research ? '' : 'active'}
        onClick={() => {
          go(idx)
          setFold(false)
        }}
      >
        <BookOpen />
        课程学习
      </button>
      <button onClick={() => show('交互实验室')}>
        <FlaskConical />
        交互实验室
      </button>
      <button onClick={() => show('公式手册')}>
        <BookMarked />
        公式手册
      </button>
      <button className={research ? 'active' : ''} onClick={openResearch}>
        <LibraryBig /> 研究导读
      </button>
    </>
  )
  return (
    <div className={'app' + (light ? ' light' : '') + (fold ? ' fold' : '') + (mobile ? ' drawer' : '')}>
      <header className="top">
        <button className="icon mobile" onClick={() => setMobile(!mobile)} aria-label="切换课程目录">
          {mobile ? <X /> : <Menu />}
        </button>
        <button className="brand" onClick={() => go(0)} title="回到第一课">
          <img alt="" width="39" src="./flow.svg" />
          FlowLab
        </button>
        <nav>{nav}</nav>
        <div className="utilities">
          <button className="search" onClick={() => show('搜索课程')} aria-label="搜索课程">
            <Search size={17} />
            <span>搜索课程</span>
            <kbd>⌘ K</kbd>
          </button>
          <a
            className="icon"
            href={repo}
            title="GitHub 仓库"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub 仓库"
          >
            <Github />
          </a>
          <button
            className="icon"
            onClick={() => setLight(!light)}
            title="切换明暗主题"
            aria-label="切换明暗主题"
          >
            {light ? <Moon /> : <Sun />}
          </button>
        </div>
      </header>
      {mobile && <button className="shade" aria-label="收起课程目录" onClick={() => setMobile(false)} />}
      <aside>
        <div className="sidebar-top">
          <div className="side-title">
            课程目录
            <button
              className="icon"
              aria-label="收起侧栏"
              title="收起侧栏"
              onClick={() => {
                setFold(true)
                setMobile(false)
              }}
            >
              <PanelLeftClose size={18} />
            </button>
          </div>
          <div className="progress-text">
            <span>学习进度</span>
            <span>
              {done.length} / {lessons.length} 节
            </span>
          </div>
          <div className="progress" role="progressbar" aria-label="学习进度" aria-valuenow={progress}>
            <i style={{ width: progress + '%' }} />
          </div>
        </div>
        <div className="contents">
          <nav>{nav}</nav>
          {chapters.map((name, c) => (
            <div className={'group ' + (!research && chapter === c ? 'current' : '')} key={name}>
              <button
                className="chapter"
                onClick={() => openCh(toggle(open, c))}
                aria-expanded={open.includes(c)}
              >
                <span>{pad(c + 1)}</span>
                {name}
                <ChevronDown size={16} />
              </button>
              {open.includes(c) &&
                lessons.map(
                  (l, i) =>
                    chapterOf(i) === c && (
                      <button
                        ref={!research && idx === i ? selected : null}
                        className={
                          'lesson ' +
                          (!research && idx === i ? 'chosen ' : '') +
                          (done.includes(i) ? 'finished' : '')
                        }
                        key={l.id}
                        onClick={() => go(i)}
                        aria-current={!research && idx === i ? 'step' : undefined}
                      >
                        <i>{done.includes(i) && <Check size={10} strokeWidth={3} />}</i>
                        <span>{l.id}</span>
                        {l.short ?? l.title}
                      </button>
                    ),
                )}
            </div>
          ))}
        </div>
        <div className="library">
          <button onClick={() => show('我的收藏')}>
            <Bookmark />
            我的收藏
          </button>
          <button
            onClick={() => {
              show('学习笔记')
              switchTab(true)
            }}
          >
            <NotebookPen />
            我的笔记
          </button>
        </div>
      </aside>
      <main>
        {research ? (
          <Research go={go} />
        ) : (
          <article>
            <div className="meta">
              {fold && (
                <button
                  className="icon unfold"
                  title="展开侧栏"
                  aria-label="展开侧栏"
                  onClick={() => setFold(false)}
                >
                  <PanelLeftOpen />
                </button>
              )}
              <span className="eyebrow">第 {pad(chapter + 1)} 章</span>
              <ChevronRight size={14} />
              <span>{chapters[chapter]}</span>
              <i />
              <span className="duration">
                <Clock3 size={15} />
                {current.minutes} 分钟
              </span>
              <div className="actions">
                {notesButton}
                <button
                  onClick={() => star(toggle(stars, idx))}
                  className={isSaved ? 'on' : ''}
                  aria-label={isSaved ? '取消收藏' : '收藏本课'}
                  title={isSaved ? '取消收藏' : '收藏本课'}
                >
                  <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
            <h1>{current.title}</h1>
            <p className="intro">{current.intro}</p>
            {idx === 0 ? (
              <Flow />
            ) : (
              <Suspense fallback={<div className="loading">正在准备交互实验…</div>}>
                <Lab key={idx} id={current.id} title={current.lab} />
              </Suspense>
            )}
            {idx !== 0 && <Credits id={current.id} />}
            {current.sections.map(([heading, body, eq], i) =>
              current.id === '1.2' && i === 2 ? (
                <details key={heading} className="copy">
                  <summary>{heading}</summary>
                  <Rich text={body} />
                  <Formula s={current.sections[i]} />
                </details>
              ) : (
                <section className="copy" key={heading}>
                  <h2>
                    {i === 0 ? <Lightbulb /> : eq ? <Sigma /> : <FileText />}
                    {heading}
                  </h2>
                  <Rich text={body} />
                  {eq && <Formula s={current.sections[i]} />}
                </section>
              ),
            )}
            {idx === 0 && (
              <>
                <Credits id={current.id} />
                <button
                  className="chapterLink"
                  onClick={() => go(lessons.findIndex((l) => l.id === '9.1'))}
                >
                  <FlaskConical size={18} />
                  <span>
                    第 09 章　从一帧观测到一次抓取<small>π₀ · π₀.₅ · SmolVLA</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              </>
            )}
            {current.code && <Code code={current.code} />}
            {project && (
              <section className="copy practicum">
                <h2>
                  <FlaskConical />
                  {project.title}
                </h2>
                <Rich text={project.description} />
                <Code code={project.code} language={project.language} />
                {project.link ? (
                  <a href={project.link[1]} target="_blank" rel="noreferrer">
                    {project.link[0]}
                    <ExternalLink size={15} />
                  </a>
                ) : (
                  project.download && (
                    <a href={'./' + project.download} download>
                      下载实验脚本 {project.download}
                      <ArrowRight size={16} />
                    </a>
                  )
                )}
              </section>
            )}
            {current.links && (
              <div className="sources">
                <h3>论文与项目资料</h3>
                {current.links.map(([label, url]) => (
                  <a href={url} target="_blank" rel="noreferrer" key={url}>
                    {label}
                    <ExternalLink size={14} />
                  </a>
                ))}
              </div>
            )}
            <Quiz
              idx={idx}
              answer={answers[idx] === -1 ? undefined : answers[idx]}
              choose={(n) => answer({ ...answers, [idx]: n })}
            />
            <footer>
              <button className="textbtn" disabled={!idx} onClick={() => go(idx - 1)}>
                <ArrowLeft />
                上一节
              </button>
              <button
                className="complete"
                aria-pressed={done.includes(idx)}
                onClick={() => complete(toggle(done, idx))}
              >
                <CircleCheck />
                {done.includes(idx) ? '已学完' : '标记为学完'}
              </button>
              <button
                className="primary"
                onClick={() => {
                  if (!done.includes(idx)) complete([...done, idx])
                  if (idx === lessons.length - 1) show('学习报告')
                  else go(idx + 1)
                }}
              >
                {idx === lessons.length - 1 ? '完成课程' : done.includes(idx) ? '下一节' : '学完并继续'}
                <ArrowRight />
              </button>
            </footer>
          </article>
        )}
      </main>
      {panel && (
        <Modal name={panel} close={() => show(null)}>
          {panel === '学习笔记' ? (
            <>
              <div className="tabs">
                <button className={!tab ? 'on' : ''} onClick={() => switchTab(false)}>
                  本节笔记
                </button>
                <button className={tab ? 'on' : ''} onClick={() => switchTab(true)}>
                  全部笔记
                </button>
              </div>
              {tab ? (
                list
              ) : (
                <>
                  <h3>
                    {current.id}　{current.title}
                  </h3>
                  <textarea
                    value={notes[idx] ?? ''}
                    onChange={(e) => note({ ...notes, [idx]: e.target.value })}
                    placeholder="记录你的理解、疑问和实验结果…"
                    aria-label="本节笔记"
                  />
                  <small>笔记自动保存在此浏览器中</small>
                </>
              )}
            </>
          ) : panel === '我的收藏' ? (
            list
          ) : panel === '学习报告' ? (
            <>
              <h3>
                <GraduationCap />
                已学完 {done.length} / {lessons.length} 节 · 答对{' '}
                {lessons.filter((l, i) => answers[i] === l.quiz[2]).length} 道题
              </h3>
              {done.length < lessons.length && <h3>还可以继续学习</h3>}
              {list}
            </>
          ) : (
            <>
              <label className="query">
                <Search />
                <input
                  autoFocus
                  placeholder={panel === '公式手册' ? '搜索符号、公式或章节…' : '搜索课程标题、内容或项目…'}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (!e.nativeEvent.isComposing && e.key === 'Enter' && results.length) go(results[0].i)
                  }}
                />
              </label>
              {list}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
