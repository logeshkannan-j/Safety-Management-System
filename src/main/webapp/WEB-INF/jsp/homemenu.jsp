<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Menu</title>


<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>


</head>
<body>

<div>
<nav class="navbar navbar-expand-lg navbar-dark bg-dark"> 
    <div class="container-fluid">
        <div class="collapse navbar-collapse" id="navbarNav">
            
            <ul class="navbar-nav">
                <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/index">Home</a></li>
                <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/about">About</a></li>
                <li class="nav-item"><a class="nav-link text-white" href="http://localhost:8080/contact">Contact</a></li>
            </ul>
            
            <ul class="navbar-nav ms-auto">
                <li class="nav-item dropdown">
                    <a class="nav-link dropdown-toggle text-white" href="#" id="navbarDropdown" role="button" data-bs-toggle="dropdown" aria-expanded="false">
                        Login
                    </a>
                    <ul class="dropdown-menu dropdown-menu-end" aria-labelledby="navbarDropdown">
                        <li><a class="dropdown-item" href="http://localhost:8080/login">Admin Login</a></li>
                        <li><a class="dropdown-item" href="http://localhost:8080/safetyofficerlogin">Safety Officer Login</a></li>
                        <li><a class="dropdown-item" href="http://localhost:8080/employeelogin">Employee Login</a></li>
                    </ul>
                </li>
            </ul>
        </div>
    </div>
</nav>


</div>
</body>
</html>
