package com.safety.safetysystem.repo;

import org.springframework.data.jpa.repository.JpaRepository;

import com.safety.safetysystem.model.Employee;


public interface EmployeeRepo extends JpaRepository<Employee, Integer> {

}
