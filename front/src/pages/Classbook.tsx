import { useEffect, useState } from "react"
import Modal from "react-modal"
import { useForm } from "react-hook-form"
import { Axios } from "../lib/api"
import type { IStudent, ILesson, IRank, IResponse } from "../types"

Modal.setAppElement("#root")

export const Classbook = () => {
  const [students, setStudents] = useState<IStudent[]>([])
  const [lessons, setLessons] = useState<ILesson[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const [isLessonModalOpen, setLessonModalOpen] = useState(false)
  const [isRankModalOpen, setRankModalOpen] = useState(false)
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null)



  const { register, handleSubmit, reset } = useForm<{ title: string }>()
  const { register: registerRank, handleSubmit: handleRankSubmit, reset: resetRank } =
    useForm<{ student: number; rank: number }>()

  useEffect(() => {
    setLoading(true)
    setError("")

    Promise.all([
      Axios.get("/classbook/students"),
      Axios.get("/classbook/lessons")
    ])
      .then(([studentsRes, lessonsRes]) => {
        const studentsData =
          studentsRes?.data?.payload ?? studentsRes?.data ?? studentsRes?.data?.students ?? []
        const lessonsData =
          lessonsRes?.data?.payload ?? lessonsRes?.data ?? lessonsRes?.data?.lessons ?? []

        console.log("raw studentsRes:", studentsRes?.data)
        console.log("raw lessonsRes:", lessonsRes?.data)

        const validStudents = Array.isArray(studentsData)
          ? studentsData.filter((s) => s && (s.id || s.name))
          : []
        const validLessons = Array.isArray(lessonsData)
          ? lessonsData.filter((l) => l && (l.id || l.title))
          : []

        const normalizedLessons = validLessons.map((l: any, idx: number) => ({
          id: typeof l.id === "number" ? l.id : idx + 1,
          title: l.title ?? `Lesson ${idx + 1}`,
          ranks: Array.isArray(l.ranks) ? l.ranks : []
        }))

        setStudents(validStudents)
        setLessons(normalizedLessons)
      })
      .catch((err) => {
        console.error("fetch error:", err)
        setError("Failed to fetch data from server")
      })
      .finally(() => setLoading(false))
  }, [])

  const getGrade = (lesson: ILesson, studentId: number) => {
    if (!lesson || !Array.isArray(lesson.ranks)) return "-"
    const rank = lesson.ranks.find((r: IRank) => r.studentId === studentId)
    return rank ? rank.rate : "-"
  }


  const onAddLesson = (data: { title: string }) => {
    if (!data?.title || !data.title.trim()) {
      alert("Please enter a title")
      return
    }

    Axios.post<IResponse<ILesson>>("/classbook/lessons", { title: data.title.trim() })
      .then((res) => {
        
        const newLesson = res?.data?.payload ?? res?.data ?? null
        if (!newLesson) {
          alert("Server did not return created lesson")
          return
        }


        const normalized = {
          id: newLesson.id ?? lessons.length + 1,
          title: newLesson.title ?? data.title,
          ranks: Array.isArray(newLesson.ranks) ? newLesson.ranks : []
        }
        setLessons((prev) => [...prev, normalized])
        reset()
        setLessonModalOpen(false)
      })
      .catch((err) => {
        console.error("add lesson error:", err)
        alert("Failed to add lesson")
      })
  }

  
  const openRankModal = (lessonId: number) => {
    setSelectedLessonId(lessonId)
    setRankModalOpen(true)
  }


  const onAddRank = (data: { student: number; rank: number }) => {
    if (!selectedLessonId) return
    if (!data.student || data.rank === undefined || data.rank === null) {
      alert("Please choose a student and a rank")
      return
    }

    Axios.post<IResponse<IRank>>(`/classbook/lessons/${selectedLessonId}/rank`, {
      student: data.student,
      rank: data.rank
    })
      .then((res) => {
        const added = res?.data?.payload ?? res?.data ?? null
        if (!added) {
          alert("Server did not return the new rank")
          return
        }

        setLessons((prev) =>
          prev.map((l) =>
            l.id === selectedLessonId ? { ...l, ranks: [...(l.ranks ?? []), added] } : l
          )
        )
        resetRank()
        setRankModalOpen(false)
      })
      .catch((err) => {
        console.error("add rank error:", err)
        alert("Failed to add rank")
      })
  }

  if (loading) return <div>Loading...</div>
  if (error) return <div className="text-red-500">{error}</div>


  const validLessons = Array.isArray(lessons) ? lessons : []
  const validStudents = Array.isArray(students) ? students : []

  return (
    <div className="p-4 space-y-8">
      <div className="flex space-x-4 mb-4">
        <button
          onClick={() => setLessonModalOpen(true)}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Add Lesson
        </button>
      </div>

      <h2 className="text-xl font-semibold mb-2">Students & Grades</h2>
      <table className="min-w-full border border-gray-300">
        <thead className="bg-gray-100">
          <tr>
            <th className="border px-4 py-2">Name</th>
            <th className="border px-4 py-2">Surname</th>
            {validLessons.map((lesson, idx) => (
              <th key={lesson.id ?? idx} className="border px-4 py-2">
                L{idx + 1}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {validStudents.length === 0 ? (
            <tr>
              <td className="border px-4 py-2" colSpan={2 + validLessons.length}>
                No students
              </td>
            </tr>
          ) : (
            validStudents.map((student) => (
              <tr key={student.id} className="text-center">
                <td className="border px-4 py-2">{student.name}</td>
                <td className="border px-4 py-2">{student.surname}</td>
                {validLessons.map((lesson) => (
                  <td
                    key={lesson.id}
                    className="border px-4 py-2 cursor-pointer hover:bg-gray-200"
                    onClick={() => {
                     
                      if (getGrade(lesson, student.id) === "-") openRankModal(lesson.id)
                    }}
                    title="Click to add grade (only if empty)"
                  >
                    {getGrade(lesson, student.id)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>

      <h2 className="text-xl font-semibold mt-6 mb-2">Lessons</h2>
      <table className="min-w-full border border-gray-300">
        <thead className="bg-gray-100">
          <tr>
            <th className="border px-4 py-2">Lesson Code</th>
            <th className="border px-4 py-2">Lesson Title</th>
          </tr>
        </thead>
        <tbody>
          {validLessons.length === 0 ? (
            <tr>
              <td className="border px-4 py-2" colSpan={2}>
                No lessons
              </td>
            </tr>
          ) : (
            validLessons.map((lesson, idx) => (
              <tr key={lesson.id} className="text-center">
                <td className="border px-4 py-2">L{idx + 1}</td>
                <td className="border px-4 py-2">{lesson.title}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

     
      <Modal
        isOpen={isLessonModalOpen}
        onRequestClose={() => setLessonModalOpen(false)}
        contentLabel="Add Lesson"
        className="bg-white p-4 max-w-md mx-auto mt-20 rounded shadow"
      >
        <h2 className="text-lg font-semibold mb-2">Add Lesson</h2>
        <form onSubmit={handleSubmit(onAddLesson)} className="space-y-2">
          <input
            {...register("title", { required: true })}
            placeholder="Lesson Title"
            className="w-full border px-2 py-1"
          />
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setLessonModalOpen(false)}
              className="px-4 py-2 border rounded"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded">
              Save
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isRankModalOpen}
        onRequestClose={() => setRankModalOpen(false)}
        contentLabel="Add Rank"
        className="bg-white p-4 max-w-md mx-auto mt-20 rounded shadow"
      >
        <h2 className="text-lg font-semibold mb-2">Add Grade</h2>
        <form onSubmit={handleRankSubmit(onAddRank)} className="space-y-2">
          <select {...registerRank("student", { required: true })} className="w-full border px-2 py-1">
            <option value="">Select Student</option>
            {validStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.surname}
              </option>
            ))}
          </select>
          <input
            type="number"
            {...registerRank("rank", { required: true, min: 0, max: 10 })}
            placeholder="Grade (0-10)"
            className="w-full border px-2 py-1"
          />
          <div className="flex justify-end space-x-2">
            <button
              type="button"
              onClick={() => setRankModalOpen(false)}
              className="px-4 py-2 border rounded"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded">
              Save
            </button>
          </div>
        </form>
      </Modal>

    </div>
  )
}




