// ===== DECLARE VARIABLES =====
// ----- GLOBAL VARIABLES -----
// WebGL and Program References
var canvas, gl, program;
// GPU buffers and attribute locations
var posBuffer, colBuffer, texBuffer;
var vPosition, vColor, vTexCoord;
// Uniform locations
var modelViewMatrixLoc, projectionMatrixLoc, useTextureLoc;
// Matrices
var modelViewMatrix, projectionMatrix;
// Texture handle
var texture;

// ----- UI VARIABLES -----
// Sliders and buttons
var startBtn, pauseBtn, resetBtn;
var speedSlider, speedDown, speedUp, speedValSpan;
var depthSlider, depthDown, depthUp, depthValSpan;

// State display
var stateDisplay;

// Logical UI state
var speedMult = 1.0;         // Multiplier for animation speed
var extrusionDepth = 0.5;    // Depth for block extrusion

// ----- ANIME STATE -----
var animSeq = 0;      // Current step in the animation sequence (0..6)
var animFlag = false; // Whether the animation is running
var animFrame;        // ID returned by requestAnimationFrame

// ----- TRANSFORM VARIABLES -----
var theta = [0, 0, 0];     // Rotation angles for x,y,z (degrees)
var move = [0, 0, 0];      // Translation (x,y,z)
var scaleVal = 1.0;        // Uniform scaling
var moveSpeed = [0.04, 0.033, 0]; // Movement speed in bounce state
var axisIdx = 1;           // Selected rotation axis: 0=X, 1=Y, 2=Z
var useTexture = 0;        // 0 = no texture, 1 = use texture

// ----- GEOMETRY ARRAYS -----
var points = [];    // Vertex positions (vec4)
var colors = [];    // Vertex colors (vec4)
var texCoords = []; // Texture coordinates (vec2)

// ----- COLOR PRESET -----
// Default color theme is Purple & Gold (USM)
var colorFront = vec4(0.4, 0.0, 0.6, 1.0); // Front face color (purple)
var colorBack  = vec4(0.6, 0.0, 0.8, 1.0); // Back face color (lighter purple)
var colorSide  = vec4(0.8, 0.7, 0.0, 1.0); // Side faces (gold)

// ----- TEXTURE -----
// Standard 0..1 quad mapping for simple cases
var texMap = [vec2(0, 0), vec2(0, 1), vec2(1, 1), vec2(1, 0)];

// ===== INITIALIZATION =====
// Create geometry for CPC letters
// Cache DOM elements and hook UI callbacks
// Initialize WebGL state, buffers, shaders
// Initialize default texture
// Initial Render the static view
window.onload = function init() {

    generateGeometry();
    getUIElement();
    configWebGL();
    configureTexture(null);
    render();
};

// ===== GENERATE GEOMETRY =====
// Building the "C P C" letters from extruded blocks
// Composes multiple createBlock() calls to form letters
// CreateBlock() builds a rectangular prism and emits 6 quads (12 triangles)
function generateGeometry() {
    points = [];
    colors = [];
    texCoords = [];

    // -- Letter C (Left) --
    var c1 = -3.25;
    createBlock(c1, -1.5, 0.5, 3.0);       // Left vertical spine
    createBlock(c1 + 0.5, 1.0, 1.0, 0.5);  // Top bar
    createBlock(c1 + 0.5, -1.5, 1.0, 0.5); // Bottom bar

    // -- Letter P (Center) --
    var p = -0.75;
    createBlock(p, -1.5, 0.5, 3.0);       // Left spine of P
    createBlock(p + 0.5, 1.0, 0.5, 0.5);  // Top small bar
    createBlock(p + 0.5, 0.0, 0.5, 0.5);  // Middle small bar
    createBlock(p + 1.0, 0.0, 0.5, 1.5);  // Right vertical piece connecting top & mid

    // -- Letter C (Right) --
    var c2 = 1.75; 
    createBlock(c2, -1.5, 0.5, 3.0);       // Left Vert
    createBlock(c2 + 0.5, 1.0, 1.0, 0.5);  // Top Bar
    createBlock(c2 + 0.5, -1.5, 1.0, 0.5); // Bottom Bar
}

// ===== CREATE BLOCK =====
// createBlock(x,y,w,h)
// Build an extruded rectangular prism centered at given x/y with width w and height h
// The depth is determined by extrusionDepth (z = extrusionDepth / 2)
// For each face, this function calls quad() to push 2 triangles (6 verts)
// uMax and vMax are used to scale texture coordinates so textures can tile correctly
function createBlock(x, y, w, h) {
    var z = extrusionDepth / 2;
    var d = extrusionDepth; // Used for depth dimension in UV mapping

    // Define the 8 corners of the rectangular prism (front and back)
    var flb = vec4(x, y, z, 1.0);       // Front-Left-Bottom
    var frb = vec4(x + w, y, z, 1.0);   // Front-Right-Bottom
    var frt = vec4(x + w, y + h, z, 1.0); // Front-Right-Top
    var flt = vec4(x, y + h, z, 1.0);     // Front-Left-Top

    var blb = vec4(x, y, -z, 1.0);      // Back-Left-Bottom
    var brb = vec4(x + w, y, -z, 1.0);  // Back-Right-Bottom
    var brt = vec4(x + w, y + h, -z, 1.0); // Back-Right-Top
    var blt = vec4(x, y + h, -z, 1.0);     // Back-Left-Top

    // 1. Front Face (width x height)
    quad(flb, frb, frt, flt, colorFront, w, h);
    // 2. Back Face (width x height)
    quad(brb, blb, blt, brt, colorBack, w, h);
    // 3. Left Face (depth x height)
    quad(blb, flb, flt, blt, colorSide, d, h);
    // 4. Right Face (depth x height)
    quad(frb, brb, brt, frt, colorSide, d, h);
    // 5. Top Face (width x depth)
    quad(flt, frt, brt, blt, colorSide, w, d);
    // 6. Bottom Face (width x depth)
    quad(blb, brb, frb, flb, colorSide, w, d);
}

//  ===== QUAD =====
// quad(a,b,c,d,col,uMax,vMax)
// Emit two triangles forming a quad (a->b->c and a->c->d)
// Push positions, colors and scaled texture coordinates into arrays
// uMax/vMax are used to scale the UVs so textures can tile (if desired)
function quad(a, b, c, d, col, uMax, vMax) {
    // Triangle 1
    points.push(a); colors.push(col);
    texCoords.push(vec2(0, 0));        // Bottom-Left

    points.push(b); colors.push(col);
    texCoords.push(vec2(uMax, 0));     // Bottom-Right

    points.push(c); colors.push(col);
    texCoords.push(vec2(uMax, vMax));  // Top-Right

    // Triangle 2
    points.push(a); colors.push(col);
    texCoords.push(vec2(0, 0));        // Bottom-Left

    points.push(c); colors.push(col);
    texCoords.push(vec2(uMax, vMax));  // Top-Right

    points.push(d); colors.push(col);
    texCoords.push(vec2(0, vMax));     // Top-Left
}

// ===== GET UI ELEMENT =====
// getUIElement()
// Cache DOM elements, set up listeners, and attach UI logic.
// This function contains many nested event handlers but keeps original behavior.
function getUIElement() {
    // ----- Variable Declaration -----

    // Canvas
    canvas = document.getElementById("gl-canvas");
    // Animation Control Button. (Start, Pause and Reset)
    startBtn = document.getElementById("start-btn");
    pauseBtn = document.getElementById("pause-btn");
    resetBtn = document.getElementById("reset-btn");
    // Speed Control Button. (Sliders)
    speedSlider = document.getElementById("speed-slider");
    speedDown = document.getElementById("speed-down");
    speedUp = document.getElementById("speed-up");
    speedValSpan = document.getElementById("speed-val");
    // Depth/Thickness Control Button. (Slider)
    depthSlider = document.getElementById("depth-slider");
    depthDown = document.getElementById("depth-down");
    depthUp = document.getElementById("depth-up");
    depthValSpan = document.getElementById("depth-val");
    // Texture Buttons
    var texBtn0 = document.getElementById("tex-btn-0");
    var texBtn1 = document.getElementById("tex-btn-1");
    var texBtn2 = document.getElementById("tex-btn-2");
    var texBtn3 = document.getElementById("tex-btn-3");
    // Dropdown for Theme and Custom Color Pickers
    var themeSelect = document.getElementById("theme-select");
    var customBox = document.getElementById("custom-colors-box");
    // Color Picker Variable
    var frontPick = document.getElementById("frontPicker");
    var backPick = document.getElementById("backPicker");
    var sidePick = document.getElementById("sidePicker");
    // State Display Text
    stateDisplay = document.getElementById("state-display");

    // ----- INTERNAL HELPER FUNCTIONS -----

    // Internal Helper Function (Update Slider)
    // Updates the slider within its min/max range and triggers the 'input' event
    // Implemented as a local function for encapsulation
    function updateSlider(slider, amount) {
        // Do not update if the slider is disabled.
        if (slider.disabled) return;

        // Declare variable
        var val = parseFloat(slider.value) + amount;
        var min = parseFloat(slider.min);
        var max = parseFloat(slider.max);
        // Makesure value not exceed the range
        if (val < min) val = min;
        if (val > max) val = max;
        // Set the value for slider
        slider.value = val;
        slider.dispatchEvent(new Event('input')); // Trigger listeners
    }

    // Internal Helper Function (Texture Click)
    // Update visual of button when user select the texture
    // Update the geometry with texture selected by user
    function handleTextureClick(index) {
        // 1. Visual Update
        // Reset everyone to normal style
        texBtn0.className = "tex-box";
        texBtn1.className = "tex-box";
        texBtn2.className = "tex-box";
        texBtn3.className = "tex-box";
        
        // Highlight the clicked one
        document.getElementById("tex-btn-" + index).className = "tex-box active";

        // 2. Logic Update
        if (index === 0) {
            // Not using texture
            useTexture = 0;
            render();
        } else {
            // Use Texture
            useTexture = 1;
            var targetSrc = textureList[index];
            // Create new temp variable to store image
            var tempImage = new Image();
            tempImage.src = targetSrc;
            tempImage.onload = function() {
                configureTexture(tempImage);
                render();
            };
        }
    }

    // Internal Helper Function (Disable UI Elements)
    // Dont allow user to make change on geometry when animation running
    // Disable all the UI element/buttons
    function disableUI() {
        // Disable UI Buttons
        // Speed Control Buttons
        speedDown.disabled = true;
        speedUp.disabled = true;
        speedSlider.disabled = true;
        // Depth/Thickness Control Buttons
        depthDown.disabled = true;
        depthUp.disabled = true;
        depthSlider.disabled = true;
        // Theme Selector Buttons
        themeSelect.disabled = true;
        frontPick.disabled = true;
        backPick.disabled = true;
        sidePick.disabled = true;
        // Texture Selector Buttons
        texBtn0.classList.add("locked");
        texBtn1.classList.add("locked");
        texBtn2.classList.add("locked");
        texBtn3.classList.add("locked");
        // Axis Selector Radio Buttons
        for (var i = 0; i < radios.length; i++) radios[i].disabled = true;
    }

    // Internal Helper Function (Enable UI Elements)
    // Re-enable all the UI buttons when reset
    function enableUI() {
        // Reset button states
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        pauseBtn.classList.remove("resume");
        pauseBtn.innerText = "Pause";

        speedSlider.disabled = false;
        speedDown.disabled = false;
        speedUp.disabled = false;

        depthSlider.disabled = false;
        depthDown.disabled = false;;
        depthUp.disabled = false;

        themeSelect.disabled = false;
        frontPick.disabled = false;
        backPick.disabled = false;
        sidePick.disabled = false;

        texBtn0.classList.remove("locked");
        texBtn1.classList.remove("locked");
        texBtn2.classList.remove("locked");
        texBtn3.classList.remove("locked");

        // Re-enable radios and set default checked to Y
        for (var i = 0; i < radios.length; i++) {
            radios[i].disabled = false;
            radios[i].checked = (radios[i].value == "1");
        }
    }

    // ----- UI BUTTONS SETTING/FUNCTION -----

    // Texture Button Function (Use Handle Texture Click Function)
    texBtn0.onclick = function() { handleTextureClick(0); };
    texBtn1.onclick = function() { handleTextureClick(1); };
    texBtn2.onclick = function() { handleTextureClick(2); };
    texBtn3.onclick = function() { handleTextureClick(3); };

    // Speed Slider Function
    speedSlider.oninput = function(event) { 
        // Update Value
        speedMult = parseFloat(event.target.value);
        // Update Text
        speedValSpan.innerText = speedMult.toFixed(1); 
    };
    // Speed -/+ Button Function (Using Update Slider Function)
    speedDown.onclick = function() { updateSlider(speedSlider, -0.1); };
    speedUp.onclick = function() { updateSlider(speedSlider,  0.1); };


    // Depth/Thickness Slider Function
    depthSlider.oninput = function(event) { 
        // Update Value
        extrusionDepth = parseFloat(event.target.value);
        // Update Text
        depthValSpan.innerText = extrusionDepth.toFixed(1);
        // Re-generate geometry using new depth
        recompute(); 
    };
    // Depth -/+ Button Function (Using Update Slider Function)
    depthDown.onclick = function() { updateSlider(depthSlider, -0.1); };
    depthUp.onclick   = function() { updateSlider(depthSlider,  0.1); };


    // Theme Select Function
    themeSelect.onchange = function() {
        // Declare variable value
        var val = themeSelect.value;

        // Show Color Picker if user select "Custom"
        if (val === "custom") {
            // Show the hidden color picker.
            customBox.style.display = "block";
            // Assign color value from color picker.
            colorFront = hexToVec4(frontPick.value);
            colorBack  = hexToVec4(backPick.value);
            colorSide  = hexToVec4(sidePick.value);
        }
        // Use Preset Color Theme
        else {
            // Hide Color Picker
            customBox.style.display = "none";
            // Theme 1
            if (val === "usm") { // Purple & Gold
                colorFront = vec4(0.4, 0.0, 0.6, 1.0);
                colorBack  = vec4(0.6, 0.0, 0.8, 1.0);
                colorSide  = vec4(0.8, 0.7, 0.0, 1.0);
            }
            // Theme 2 
            else if (val === "ocean") { // Blue & Cyan
                colorFront = vec4(0.0, 0.3, 0.6, 1.0);
                colorBack  = vec4(0.0, 0.5, 0.8, 1.0);
                colorSide  = vec4(0.0, 0.8, 0.9, 1.0);
            } 
            // Theme 3
            else if (val === "fire") { // Red & Orange
                colorFront = vec4(0.8, 0.1, 0.0, 1.0);
                colorBack  = vec4(0.6, 0.0, 0.0, 1.0);
                colorSide  = vec4(1.0, 0.6, 0.0, 1.0);
            }
        }
        // Rebuild the Geometry with new color.
        recompute();
    };
    // Color pickers update the vec4 colors directly and rebuild geometry
    // Real time update color for the geometry.
    frontPick.oninput = function(e) { colorFront = hexToVec4(e.target.value); recompute(); };
    backPick.oninput  = function(e) { colorBack  = hexToVec4(e.target.value); recompute(); };
    sidePick.oninput  = function(e) { colorSide  = hexToVec4(e.target.value); recompute(); };

    // Axis Select Radio Button Function
    var radios = document.getElementsByName("axis");
    for (var i = 0; i < radios.length; i++) {
        radios[i].onchange = function() {
            if (!animFlag && animSeq === 0) { // Only while stopped
                axisIdx = parseInt(this.value);
                if (!animFlag) render(); // Update static view immediately
            }
        };
    }


    // Start Button Function
    startBtn.onclick = function() {
        if (!animFlag) {
            // Go to top immediately when start to see the animation.
            window.scrollTo(0, 0);
            // Start Animation
            animFlag = true;

            // Disable start button
            startBtn.disabled = true;
            // Enable Pause button
            pauseBtn.disabled = false;
            pauseBtn.innerText = "Pause";

            // Disable other UI Buttons
            disableUI();

            // Reset animation-specific values and start the loop
            resetValue();
            animUpdate();
        }
    }

    // Pause/Resume Button Function
    // When resuming, call animUpdate to restart loop
    // When pausing, change label to "Resume" and stop (animUpdate will stop requesting frames)
    pauseBtn.onclick = function() {
        // Toggles animFlag
        animFlag = !animFlag;

        // Playing state
        if (animFlag) {
            // Set to Pause Button
            pauseBtn.innerText = "Pause";
            pauseBtn.classList.remove("resume"); // Change Style
            animUpdate(); // Resume loop
        } 
        // Pause state
        else {
            // Set to Resume Button
            pauseBtn.innerText = "Resume";
            pauseBtn.classList.add("resume"); // Change Style
            // Loop will stop naturally because animFlag is false
        }
    }

    // Reset Button Function
    // Immediately stop animation, restore defaults
    // Re-enable UI controls and Regenerate geometry with defaults
    resetBtn.onclick = function() {
        // Stop animation frame loop
        animFlag = false;
        window.cancelAnimationFrame(animFrame);

        // Reset logic state and Default Values
        resetValue();
        // Set Default Texture (OFF)
        handleTextureClick(0);
        useTexture = 0; // Default Texture(None)
        speedMult = 1.0; // Default Speed
        extrusionDepth = 0.5; // Default Thickness
        axisIdx = 1; // Default Y-axis
        
        // Reset State Visually
        stateDisplay.innerText = "Current State: Original Position/Start";
        stateDisplay.style.color = "#4CAF50";
        stateDisplay.style.textShadow = "0px 0px 15px #4CAF50";
        // Reset Speed Sliders visually
        speedSlider.value = 1.0;
        speedValSpan.innerText = "1.0";
        // Reset Depth Sliders visually
        depthSlider.value = 0.5;
        depthValSpan.innerText = "0.5";
        // Reset theme and color pickers to defaults
        themeSelect.value = "usm";
        customBox.style.display = "none";
        // Default Color
        frontPick.value = "#660099";
        backPick.value = "#9900cc";
        sidePick.value = "#ccb300";
        colorFront = vec4(0.4, 0.0, 0.6, 1.0);
        colorBack  = vec4(0.6, 0.0, 0.8, 1.0);
        colorSide  = vec4(0.8, 0.7, 0.0, 1.0);

        // Re-enable UI Buttons
        enableUI();

        // Rebuild geometry and redraw initial state
        recompute();
    };

    // ----- KEYBOARD SHORTCUTS -----
    window.onkeydown = function(event) {
        var key = event.key.toLowerCase(); // Convert 'S' to 's' for safety

        // 1. Spacebar -> Pause/Continue
        if (event.code === "Space") {
            event.preventDefault(); // Stop screen scrolling
            if (!pauseBtn.disabled) {
                pauseBtn.click();
            }
        }
        // 2. 'S' Key -> Start Sequence
        if (key === "s") {
            // Only click if the button is active (not disabled)
            if (!startBtn.disabled) {
                startBtn.click();
            }
        }
        // 3. 'R' Key -> Reset
        if (key === "r") {
            // Only reset if the sequence has actually started
            // (We know it started if startBtn is currently disabled)
            if (startBtn.disabled) {
                resetBtn.click();
            }
        }
    };

}

// ===== CONFIG WEBGL =====
// configWebGL()
// Initialize WebGL, create buffers, upload initial data, and bind attributes/uniforms
// This mirrors the original logic but is grouped and commented for clarity
function configWebGL() {
    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) { alert("WebGL isn't available"); }

    // Set viewport and clear color
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.1, 0.1, 0.1, 1.0);

    // Enable depth testing(hidden-surface removal)
    gl.enable(gl.DEPTH_TEST);

    // Compile the vertex and fragment shaders and link to WebGL
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // ---------------- Position Buffer ----------------
    // Create buffers and link them to the corresponding attribute variables in vertex and fragment shaders
    // Buffer for positions
    posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(points), gl.STATIC_DRAW);

    vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    // ---------------- Color Buffer ----------------
    // Buffer for colors
    colBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(colors), gl.STATIC_DRAW);

    vColor = gl.getAttribLocation(program, "vColor");
    gl.vertexAttribPointer(vColor, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vColor);

    // ---------------- Texture Coordinate Buffer ----------------
    // Buffer for textures
    texBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(texCoords), gl.STATIC_DRAW);

    vTexCoord = gl.getAttribLocation(program, "vTexCoord");
    gl.vertexAttribPointer(vTexCoord, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vTexCoord);

    // Get the location of the uniform variables within a compiled shader program
    modelViewMatrixLoc = gl.getUniformLocation(program, "modelViewMatrix");
    projectionMatrixLoc = gl.getUniformLocation(program, "projectionMatrix");
    useTextureLoc = gl.getUniformLocation(program, "uUseTexture");
}

// ===== RENDER =====
// render()
// Render the static (non-animating) view
// Similar to animUpdate but without changing animation state variables
function render() {
    // Clear the color buffer and the depth buffer before rendering a new frame
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Tell shader whether to use texture
    gl.uniform1f(useTextureLoc, useTexture);

    // Projection Matrix
    // Pass a 4x4 projection matrix from JavaScript to the GPU for use in shader
    // ortho(left, right, bottom, top, near, far)
    projectionMatrix = ortho(-12, 12, -6.75, 6.75, -10, 10);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    // Pass a 4x4 model view matrix from JavaScript to the GPU for use in shader
    modelViewMatrix = mat4();
    // Apply rotation based on current axis selection
    if (axisIdx === 0) {
        modelViewMatrix = mult(modelViewMatrix, rotateX(theta[0]));
    } else if (axisIdx === 1) {
        modelViewMatrix = mult(modelViewMatrix, rotateY(theta[1]));
    } else if (axisIdx === 2) {
        modelViewMatrix = mult(modelViewMatrix, rotateZ(theta[2]));
    }
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw the primitive / geometric shape
    gl.drawArrays(gl.TRIANGLES, 0, points.length);
}

// ===== RESET VALUE =====
// resetValue()
// Helper to reset transform/sequence variables
function resetValue() {
    theta = [0, 0, 0];
    move = [0, 0, 0];
    scaleVal = 1.0;
    animSeq = 0;
    moveSpeed = [0.04, 0.033, 0];
}

// ===== ANIMATION UPDATE =====
// animUpdate()
// Main animation loop. Updates transform parameters depending on animSeq,
// then computes matrices, uploads uniforms and draws.
// Uses requestAnimationFrame to continue while animFlag is true.
function animUpdate() {
    // Clear the color buffer and the depth buffer before rendering a new frame
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // Angle increment per frame (degrees)
    var d = 2.0 * speedMult;
    // Update state text according to current sequence
    updateStateDisplay(animSeq);

    // Switch case to handle the ongoing animation sequence
    // The animation is executed sequentially from case 0 to case n
    switch (animSeq) {
        case 0: // Rotate positive 180 degrees
            theta[axisIdx] += d;
            if (theta[axisIdx] >= 180) { theta[axisIdx] = 180; animSeq++; }
            break;

        case 1: // Rotate back to 0
            theta[axisIdx] -= d;
            if (theta[axisIdx] <= 0) { theta[axisIdx] = 0; animSeq++; }
            break;

        case 2: // Rotate negative 180 degrees
            theta[axisIdx] -= d;
            if (theta[axisIdx] <= -180) { theta[axisIdx] = -180; animSeq++; }
            break;

        case 3: // Rotate back to 0
            theta[axisIdx] += d;
            if (theta[axisIdx] >= 0) { theta[axisIdx] = 0; animSeq++; }
            break;

        case 4: // Scale up to full screen
            scaleVal += 0.015 * speedMult;
            if (scaleVal >= 3.5) { scaleVal = 3.5; animSeq++; }
            break;

        case 5: // Scale down to normal size
            scaleVal -= 0.015 * speedMult;
            if (scaleVal <= 1.0) { scaleVal = 1.0; animSeq++; }
            break;

        case 6: // Infinite bounce: update move[] and bounce on limits
            move[0] += moveSpeed[0] * speedMult;
            move[1] += moveSpeed[1] * speedMult;

            // Physical limit for bouncing
            var limitX = 8.5;
            var limitY = 5.25;

            if (move[0] > limitX || move[0] < -limitX) {
                moveSpeed[0] = -moveSpeed[0];
                randomColor(); // Randomize colors when bouncing X
            }
            if (move[1] > limitY || move[1] < -limitY) {
                moveSpeed[1] = -moveSpeed[1];
                randomColor(); // Randomize colors when bouncing Y
            }
            break;
    }

    // --- Matrix & uniform updates ---
    // Tell shader whether to use texture
    gl.uniform1f(useTextureLoc, useTexture);

    // Set projection matrix (orthographic) and upload
    projectionMatrix = ortho(-12, 12, -6.75, 6.75, -10, 10);
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));

    // Build modelViewMatrix from identity, translate, rotate and scale
    modelViewMatrix = mat4();
    modelViewMatrix = mult(modelViewMatrix, translate(move[0], move[1], move[2]));

    // Apply rotation based on selected axis (X, Y, or Z)
    if (axisIdx === 0) {
        modelViewMatrix = mult(modelViewMatrix, rotateX(theta[0]));
    } else if (axisIdx === 1) {
        modelViewMatrix = mult(modelViewMatrix, rotateY(theta[1]));
    } else if (axisIdx === 2) {
        modelViewMatrix = mult(modelViewMatrix, rotateZ(theta[2]));
    }

    // Apply uniform scaling
    modelViewMatrix = mult(modelViewMatrix, scale(scaleVal, scaleVal, 1));

    // Upload the modelViewMatrix to the GPU
    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));

    // Draw all triangles (points.length is in vertices)
    gl.drawArrays(gl.TRIANGLES, 0, points.length);

    // Continue animation if requested
    if (animFlag) animFrame = window.requestAnimationFrame(animUpdate);
}

// ===== RECOMPUTE =====
// recompute()
// Re-generate the geometry arrays (points/colors/texCoords)
// Re-upload buffers to GPU
// If animation is not running, render the static view
function recompute() {
    generateGeometry();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(points), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(colors), gl.STATIC_DRAW);

    // Update texture coordinate buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(texCoords), gl.STATIC_DRAW);

    if (!animFlag) render();
}

// ===== GENERATE RANDOM COLOR =====
// randomColor()
// Generates a random color set and applies it to front/back/side colors
// Calls recompute() to rebuild geometry with new colors
function randomColor() {
    var r = Math.random(); var g = Math.random(); var b = Math.random();
    colorFront = vec4(r, g, b, 1.0);
    colorBack = vec4(r*0.5, g*0.5, b*0.5, 1.0);
    colorSide = vec4(r*0.7, g*0.7, b*0.7, 1.0);
    recompute();
}

// ===== HEX TO VEC4 CONVERT =====
// hexToVec4(hex)
// Convert a hex color string like "#rrggbb" into a vec4 (0..1)
// Returns vec4(r,g,b,1.0)
function hexToVec4(hex) {
    var r = parseInt(hex.substr(1, 2), 16) / 255;
    var g = parseInt(hex.substr(3, 2), 16) / 255;
    var b = parseInt(hex.substr(5, 2), 16) / 255;
    return vec4(r, g, b, 1.0);
}

// ===== CONFIGURE TEXTURE =====
// configureTexture(image)
// If image is provided: upload it to GPU, choose filtering/wrap based on power-of-two
// If image is null: create a 1x1 blue pixel as fallback
function configureTexture(image) {
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    
    if (image) {
        // Upload the real image into the texture
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        
        if (isPowerOf2(image.width) && isPowerOf2(image.height)) {
            // Power-of-two images can use mipmaps and REPEAT wrapping
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        } else {
            // Non-power-of-two: use clamp-to-edge and linear filtering
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        }
    } else {
        // Fallback: 1x1 blue pixel (prevents "texture incomplete" warnings)
        gl.texImage2D(
            gl.TEXTURE_2D, 0, gl.RGBA,
            1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array([0, 0, 255, 255]) // Blue opaque pixel
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    
    // Bind the texture unit (texture unit 0)
    gl.uniform1i(gl.getUniformLocation(program, "texture"), 0);
}

// ===== POWER OF 2 CHECK =====
// isPowerOf2(value)
// Utility to check whether 'value' is a power of two.
// Used to determine if mipmaps/wrapping are allowed for image textures.
function isPowerOf2(value) {
    return (value & (value - 1)) == 0;
}

// ===== UPDATE STATE DISPLAY =====
// updateStateDisplay(state)
// Update the text display that informs user of the current animation step
// Also adjusts color for visibility when running
function updateStateDisplay(state) {
    var text = "";
    switch (state) {
        case 0: text = "Current State: Rotate to right 180 degree"; break;
        case 1: text = "Current State: Rotate back to original orientation"; break;
        case 2: text = "Current State: Rotate to left 180 degree"; break;
        case 3: text = "Current State: Rotate back to original orientation"; break;
        case 4: text = "Current State: Scale up to full screen size"; break;
        case 5: text = "Current State: Scale down to normal size"; break;
        case 6: text = "Current State: IDLE state (Infinite transition loop)"; break;
        default: text = "Current State: Original Position/Start"; break;
    }

    stateDisplay.innerText = text;

    if (state >= 0) {
        if (!animFlag) {
            stateDisplay.style.color = "#d9534f";
            stateDisplay.style.textShadow = "0px 0px 15px #d9534f";
            // Show Paused Text if needed.
            // text = "Animation Paused"
            // stateDisplay.innerText = text;
        }
        else {
            // When there is an active state, set gold color for emphasis
            stateDisplay.style.color = "#FFD700";
            stateDisplay.style.textShadow = "0px 0px 15px #FFD700";
        }
    }
}