import { mediaFiles, mediaSlots } from "@/content/media";

/** Which prepared places still wait for a file. Exists only while developing. */
export default function MediaPage() {
  const empty = mediaSlots.filter(({ id }) => !mediaFiles[id]).length;
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Pictures and recordings</h1>
      <p className="mt-2 text-mist">
        {empty} of {mediaSlots.length} places are empty. Run <code>npm run media</code> to fill one.
      </p>
      <table className="mt-8 w-full text-left">
        <thead className="text-sm text-mist">
          <tr>
            <th className="py-2">Place</th>
            <th>Kind</th>
            <th>Caption</th>
            <th>State</th>
          </tr>
        </thead>
        <tbody>
          {mediaSlots.map(({ id, kind, caption }) => {
            const file = mediaFiles[id];
            return (
              <tr key={id} className="border-t border-white/10">
                <td className="py-2 font-mono text-sm">{id}</td>
                <td>{kind}</td>
                <td>{caption}</td>
                <td className={file ? "text-lit" : "text-mist"}>
                  {file ? `Filled on ${file.checked}` : "Empty"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </main>
  );
}
