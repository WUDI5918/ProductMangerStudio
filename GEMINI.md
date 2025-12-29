## Project Overview

This is a React-based web application called "Product Management Center". It is designed to help users generate product names based on a set of rules and options. The application features a variety of product categories, each with its own set of specific attributes that can be configured to generate a unique product name. It also includes a library to save and manage the generated product names.

The application is built with TypeScript, React, and Vite. It uses a component-based architecture, with different panels for each product category. The state of the application is managed using React hooks and context.

## Building and Running

To build and run this project, you will need to have Node.js and npm installed.

1.  **Install dependencies:**
    ```bash
    npm install
    ```

2.  **Set up environment variables:**
    Create a `.env.local` file in the root of the project and add the following line:
    ```
    GEMINI_API_KEY=your_api_key
    ```
    Replace `your_api_key` with your actual Gemini API key.

3.  **Run the development server:**
    ```bash
    npm run dev
    ```
    This will start the Vite development server and open the application in your default browser at `http://localhost:5173`.

4.  **Build for production:**
    ```bash
    npm run build
    ```
    This will create a `dist` directory with the production-ready files.

## Development Conventions

*   **Component-Based Architecture:** The application is divided into reusable components, located in the `src/components` directory.
*   **TypeScript:** The entire codebase is written in TypeScript, providing static typing and improved code quality.
*   **Styling:** The application uses inline SVG icons and what appears to be a utility-first CSS approach, likely Tailwind CSS, although it's not explicitly listed as a dependency.
*   **State Management:** Application state is managed using React hooks (`useState`, `useEffect`, `useContext`) and the Context API.
*   **File Naming:** Components are named using PascalCase (e.g., `DriverCardPanel.tsx`), while other files are named using camelCase (e.g., `utils.ts`).
*   **Code Formatting:** The code is consistently formatted, suggesting the use of a code formatter like Prettier, although no configuration file is present.
