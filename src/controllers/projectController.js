import Project from "../models/Project.js";
import logger from "../utils/logger.js";
import { getFileUrl, deleteFile } from "../middleware/upload.js";

/**
 * Transform project data based on language preference
 * @param {Object} project - Project document
 * @param {String} lang - Language code ('en', 'ar', or null for both)
 * @returns {Object} Transformed project object
 */
const transformProjectByLanguage = (project, lang) => {
  const projectObj = project.toObject ? project.toObject() : project;

  // If no language specified, return both languages
  if (!lang || (lang !== "en" && lang !== "ar")) {
    return projectObj;
  }

  // Transform title and description based on language
  const transformed = {
    ...projectObj,
    title: lang === "en" ? projectObj.title.en : projectObj.title.ar,
    description:
      lang === "en" ? projectObj.description.en : projectObj.description.ar,
  };

  return transformed;
};

/**
 * Get all projects
 * GET /api/projects?lang=en|ar
 * - Featured projects are publicly accessible
 * - Non-featured projects require admin authentication
 */
export const getAllProjects = async (req, res, next) => {
  try {
    const {
      status,
      featuredOnHomepage,
      page = 1,
      limit = 10,
      sortBy = "createdAt",
      sortOrder = "desc",
      lang, // Language parameter: 'en' or 'ar'
    } = req.query;

    // Check if user is authenticated (admin)
    const isAdmin = !!req.admin;

    // Build query
    const query = {};

    // If not admin, only show featured projects
    if (!isAdmin) {
      query.featuredOnHomepage = true;
    }

    // If admin explicitly requests featured or non-featured
    if (featuredOnHomepage !== undefined && isAdmin) {
      query.featuredOnHomepage = featuredOnHomepage === "true";
    }

    if (status) {
      query.status = status;
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "asc" ? 1 : -1;

    // Execute query
    const projects = await Project.find(query)
      .populate("createdBy", "name email")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Project.countDocuments(query);

    // Transform projects based on language preference
    const transformedProjects = projects.map((project) =>
      transformProjectByLanguage(project, lang)
    );

    res.status(200).json({
      success: true,
      data: {
        projects: transformedProjects,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit)),
        },
        language: lang || "both", // Indicate which language was returned
        isAdmin, // Indicate if user is authenticated admin
      },
    });
  } catch (error) {
    logger.error("Get all projects error", error);
    next(error);
  }
};

/**
 * Get single project by ID
 * GET /api/projects/:id?lang=en|ar
 * - Featured projects are publicly accessible
 * - Non-featured projects require admin authentication
 */
export const getProjectById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { lang } = req.query; // Language parameter: 'en' or 'ar'

    const project = await Project.findById(id).populate(
      "createdBy",
      "name email"
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    // Check if user is authenticated (admin)
    const isAdmin = !!req.admin;

    // Only admins can view non-featured projects
    // Featured projects are publicly accessible
    if (!project.featuredOnHomepage && !isAdmin) {
      logger.warn("Unauthorized access attempt to non-featured project", {
        projectId: id,
        srNo: project.srNo,
        featuredOnHomepage: project.featuredOnHomepage,
      });

      return res.status(403).json({
        success: false,
        error:
          "Access denied. Only admins can view non-featured projects. Please authenticate with admin credentials.",
      });
    }

    // Transform project based on language preference
    const transformedProject = transformProjectByLanguage(project, lang);

    res.status(200).json({
      success: true,
      data: {
        project: transformedProject,
        language: lang || "both", // Indicate which language was returned
        isAdmin, // Indicate if user is authenticated admin
      },
    });
  } catch (error) {
    logger.error("Get project by ID error", error);
    next(error);
  }
};

/**
 * Create new project
 * POST /api/projects
 */
export const createProject = async (req, res, next) => {
  try {
    const { title, description, featuredOnHomepage, status } = req.body;

    // Validate required fields
    if (!title || !title.en || !title.ar) {
      return res.status(400).json({
        success: false,
        error: "Title in both English and Arabic is required",
      });
    }

    if (!description || !description.en || !description.ar) {
      return res.status(400).json({
        success: false,
        error: "Description in both English and Arabic is required",
      });
    }

    // Handle uploaded images
    const images = [];
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => {
        images.push({
          url: getFileUrl(file.filename),
          filename: file.filename,
        });
      });
    }

    // Create project
    const project = await Project.create({
      title: {
        en: title.en.trim(),
        ar: title.ar.trim(),
      },
      description: {
        en: description.en.trim(),
        ar: description.ar.trim(),
      },
      images,
      featuredOnHomepage:
        featuredOnHomepage === true || featuredOnHomepage === "true",
      status: status || "draft",
      createdBy: req.admin.id,
    });

    logger.info("Project created successfully", {
      projectId: project._id,
      srNo: project.srNo,
    });

    res.status(201).json({
      success: true,
      message: "Project created successfully",
      data: {
        project,
      },
    });
  } catch (error) {
    // Delete uploaded files if project creation fails
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => {
        deleteFile(file.filename);
      });
    }

    logger.error("Create project error", error);
    next(error);
  }
};

/**
 * Update project
 * PUT /api/projects/:id
 */
export const updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, featuredOnHomepage, status, removeImages } =
      req.body;

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    // Update title if provided
    if (title) {
      if (title.en) project.title.en = title.en.trim();
      if (title.ar) project.title.ar = title.ar.trim();
    }

    // Update description if provided
    if (description) {
      if (description.en) project.description.en = description.en.trim();
      if (description.ar) project.description.ar = description.ar.trim();
    }

    // Update featuredOnHomepage if provided
    if (featuredOnHomepage !== undefined) {
      project.featuredOnHomepage =
        featuredOnHomepage === true || featuredOnHomepage === "true";
    }

    // Update status if provided
    if (status) {
      project.status = status;
    }

    // Handle new image uploads
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file) => ({
        url: getFileUrl(file.filename),
        filename: file.filename,
      }));

      // Check total images limit
      const totalImages = project.images.length + newImages.length;
      if (totalImages > 10) {
        // Delete newly uploaded files
        req.files.forEach((file) => {
          deleteFile(file.filename);
        });
        return res.status(400).json({
          success: false,
          error: "Maximum 10 images allowed per project",
        });
      }

      project.images.push(...newImages);
    }

    // Handle image removal
    if (removeImages && Array.isArray(removeImages)) {
      removeImages.forEach((filename) => {
        const imageIndex = project.images.findIndex(
          (img) => img.filename === filename
        );
        if (imageIndex !== -1) {
          // Delete file from filesystem
          deleteFile(filename);
          // Remove from array
          project.images.splice(imageIndex, 1);
        }
      });
    }

    await project.save();

    logger.info("Project updated successfully", {
      projectId: project._id,
      srNo: project.srNo,
    });

    res.status(200).json({
      success: true,
      message: "Project updated successfully",
      data: {
        project,
      },
    });
  } catch (error) {
    // Delete uploaded files if update fails
    if (req.files && req.files.length > 0) {
      req.files.forEach((file) => {
        deleteFile(file.filename);
      });
    }

    logger.error("Update project error", error);
    next(error);
  }
};

/**
 * Delete project
 * DELETE /api/projects/:id
 */
export const deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    // Delete all associated images
    if (project.images && project.images.length > 0) {
      project.images.forEach((image) => {
        deleteFile(image.filename);
      });
    }

    // Delete project
    await Project.findByIdAndDelete(id);

    logger.info("Project deleted successfully", {
      projectId: id,
      srNo: project.srNo,
    });

    res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    logger.error("Delete project error", error);
    next(error);
  }
};

/**
 * Toggle featured on homepage
 * PATCH /api/projects/:id/feature
 */
export const toggleFeatured = async (req, res, next) => {
  try {
    const { id } = req.params;

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        success: false,
        error: "Project not found",
      });
    }

    project.featuredOnHomepage = !project.featuredOnHomepage;
    await project.save();

    logger.info("Project featured status toggled", {
      projectId: project._id,
      featuredOnHomepage: project.featuredOnHomepage,
    });

    res.status(200).json({
      success: true,
      message: `Project ${
        project.featuredOnHomepage ? "featured" : "unfeatured"
      } successfully`,
      data: {
        project,
      },
    });
  } catch (error) {
    logger.error("Toggle featured error", error);
    next(error);
  }
};
