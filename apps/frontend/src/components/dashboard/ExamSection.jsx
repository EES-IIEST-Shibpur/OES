import ExamCard from './ExamCard';

/** A titled list of live or upcoming exams. */
export default function ExamSection({ title, exams, isLive = false, emptyMessage, onExamAction }) {
  return (
    <section className="mb-10">
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-semibold text-gray-900">
        {isLive && (
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${exams.length > 0 ? 'bg-green-600' : 'bg-gray-300'}`} />
        )}
        {title}
        {exams.length > 0 && <span className="text-sm font-medium text-gray-500">{exams.length}</span>}
      </h2>

      {exams.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 px-5 py-7 text-center text-gray-600">{emptyMessage}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((exam) => (
            <ExamCard key={exam.id} exam={exam} isLive={isLive} onStart={onExamAction} />
          ))}
        </div>
      )}
    </section>
  );
}
