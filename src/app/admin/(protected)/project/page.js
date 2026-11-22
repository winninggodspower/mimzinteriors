import {
  createProjectFormAction,
  deleteProjectAction,
  featureProjectAction,
  getAdminProjects,
  publishProjectAction,
  unfeatureProjectAction,
  unpublishProjectAction,
  updateProjectTagAction,
} from "./actions"
import CatalogDeleteButton from "@features/admin/catalogue/components/catalog-delete-button"
import CatalogItemUploadForm from "@features/admin/catalogue/components/catalog-item-upload-form"
import TagEditForm from "@features/admin/catalogue/components/tag-edit-form"
import Link from "next/link"

function TagBadge({ tag }) {
  const styles = {
    residential: "bg-emerald-100 text-emerald-800 border-emerald-300",
    commercial: "bg-blue-100 text-blue-800 border-blue-300",
    home: "bg-emerald-100 text-emerald-800 border-emerald-300",
    office: "bg-blue-100 text-blue-800 border-blue-300",
    hotel: "bg-purple-100 text-purple-800 border-purple-300",
  }
  const labels = {
    residential: "🏠 Residential",
    commercial: "🏢 Commercial",
    home: "🏠 Home",
    office: "🏢 Office",
    hotel: "🏨 Hotel",
  }

  return (
    <span className={`inline-block rounded-full border px-3 py-0.5 text-xs font-medium ${styles[tag] || styles.home}`}>
      {labels[tag] || tag}
    </span>
  )
}

export default async function AdminProjectPage() {
  const projects = await getAdminProjects()

  return (
    <div className="space-y-6">
      <CatalogItemUploadForm
        action={createProjectFormAction}
        entityLabel="Project"
        heading="Project Upload"
        description="Create projects and control whether they are visible on the catalogue page."
        toggleCreateLabel="Create Project"
        titlePlaceholder="Project Ivory"
        descriptionPlaceholder="Write a short project description"
        submitLabel="Upload Project"
        cloudinaryFolder="mimzinteriors/projects"
      />

      <section className="rounded-2xl border border-[#B58A2A]/25 bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-semibold text-slate-900">Existing Projects</h2>

        {projects.length === 0 ? (
          <p className="mt-4 text-slate-600">No projects yet. Upload your first project.</p>
        ) : (
          <div className="mt-4 grid gap-4">
            {projects.map((project) => (
              <article key={project.id} className="relative grid gap-4 rounded-xl border border-slate-200 p-4 md:grid-cols-[120px_1fr_auto] md:items-center">
                <Link
                  href={`/admin/project/${project.id}/images`}
                  aria-label={`Manage images for ${project.title}`}
                  className="absolute inset-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#B58A2A] focus:ring-offset-2"
                />

                <div className="relative z-10 pointer-events-none">
                  <img
                    src={project.profileImage}
                    alt={project.title}
                    className="h-24 w-30 rounded-lg object-cover"
                  />
                </div>

                <div className="relative z-10 pointer-events-none">
                  <h3 className="text-lg font-semibold text-slate-900">{project.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{project.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <TagBadge tag={project.tag} />
                    <span className="pointer-events-auto">
                      <TagEditForm projectId={project.id} currentTag={project.tag} action={updateProjectTagAction} />
                    </span>
                    <p className="text-xs text-slate-500">Detail images: {project.mediaCount}</p>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {project.isPublished ? "Published" : "Unpublished"}
                    </p>
                    <p className="text-xs font-medium uppercase tracking-wide text-[#7A5B1B]">
                      {project.isFeatured ? "Featured on home" : "Not featured"}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex flex-col items-start gap-2 md:items-end">
                  <Link
                    href={`/admin/project/${project.id}/images`}
                    className="rounded-lg border border-[#B58A2A]/40 bg-[#FFF7E5] px-4 py-2 text-sm font-medium text-[#7A5B1B] hover:bg-[#F9ECCF]"
                  >
                    View Images
                  </Link>

                  <form action={project.isPublished ? unpublishProjectAction : publishProjectAction}>
                    <input type="hidden" name="projectId" value={project.id} />
                    <button
                      type="submit"
                      className={`rounded-lg px-4 py-2 text-sm font-medium ${
                        project.isPublished
                          ? "bg-slate-200 text-slate-800 hover:bg-slate-300"
                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                      }`}
                    >
                      {project.isPublished ? "Unpublish" : "Publish"}
                    </button>
                  </form>
                  
                  {project.isPublished && (
                    <form action={project.isFeatured ? unfeatureProjectAction : featureProjectAction}>
                      <input type="hidden" name="projectId" value={project.id} />
                      <button
                        type="submit"
                        className={`rounded-lg px-4 py-2 text-sm font-medium ${
                          project.isFeatured
                            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                            : "bg-amber-600 text-white hover:bg-amber-700"
                        }`}
                      >
                        {project.isFeatured ? "Remove Feature" : "Feature"}
                      </button>
                    </form>
                  )}

                  <CatalogDeleteButton
                    action={deleteProjectAction}
                    entityId={project.id}
                    entityIdField="projectId"
                    entityLabel="Project"
                    entityTitle={project.title}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}